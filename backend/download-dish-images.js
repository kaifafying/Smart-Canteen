require("dotenv").config();

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const connectDB = require("./config/db");
const { Shop, MenuItem } = require("./models");

const seedPath = path.join(__dirname, "seed.js");
const imageFolder = path.join(__dirname, "..", "frontend", "public", "images");

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function getDishNames() {
  const source = fs.readFileSync(seedPath, "utf8");
  const start = source.indexOf("const menus");
  const end = source.indexOf("async function seedDatabase", start);

  if (start === -1 || end === -1) {
    throw new Error("Could not locate the menus object in seed.js.");
  }

  const menuText = source.slice(start, end);
  const result = [];

  const shopBlocks = [...menuText.matchAll(
    /([a-z0-9-]+)\s*:\s*\[([\s\S]*?)\n\s*\]/g
  )];

  for (const block of shopBlocks) {
    const slug = block[1];
    const contents = block[2];

    const dishes = [...contents.matchAll(
      /\[\s*["']([^"']+)["']\s*,\s*["']/g
    )];

    for (const dish of dishes) {
      result.push({ slug, name: dish[1] });
    }
  }

  if (!result.length) {
    throw new Error(
      "No dishes were extracted. Your seed.js menu format may be different."
    );
  }

  return result;
}

function safeFileName(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function isValidImage(buffer, mime) {
  if (!mime || !mime.startsWith("image/")) return false;
  if (!buffer || buffer.length < 8000) return false;

  const isJpeg =
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff;

  const isPng =
    buffer.subarray(0, 8).toString("hex") === "89504e470d0a1a0a";

  const isWebp =
    buffer.subarray(0, 4).toString() === "RIFF" &&
    buffer.subarray(8, 12).toString() === "WEBP";

  return isJpeg || isPng || isWebp;
}

function extensionFor(mime) {
  if (mime.includes("png")) return ".png";
  if (mime.includes("webp")) return ".webp";
  return ".jpg";
}

function scoreTitle(title, dishName) {
  const words = dishName.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const titleWords = title.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

  let score = 0;
  for (const word of words) {
    if (word.length > 2 && titleWords.includes(word)) score += 2;
  }

  if (title.toLowerCase().includes("food")) score += 1;
  if (title.toLowerCase().includes("dish")) score += 1;

  return score;
}

async function searchCommons(dishName) {
  const searches = [
    `${dishName} food`,
    `${dishName} dish`,
    `${dishName}`
  ];

  for (const searchText of searches) {
    const url = new URL("https://commons.wikimedia.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: searchText,
      gsrnamespace: "6",
      gsrlimit: "20",
      prop: "imageinfo",
      iiprop: "url|mime|size",
      iiurlwidth: "1000",
      format: "json"
    });

    const response = await fetch(url, {
      headers: {
        "User-Agent": "SmartCanteenStudentProject/1.0 (image downloader)"
      }
    });

    if (!response.ok) continue;

    const data = await response.json();
    const pages = Object.values(data.query?.pages || [])
      .filter(page => page.imageinfo?.[0]?.thumburl)
      .sort((a, b) =>
        scoreTitle(b.title, dishName) - scoreTitle(a.title, dishName)
      );

    if (pages.length) return pages;
    await sleep(300);
  }

  return [];
}

async function downloadUniqueImage(dishName, usedHashes, usedPageIds) {
  const pages = await searchCommons(dishName);

  for (const page of pages) {
    if (usedPageIds.has(String(page.pageid))) continue;

    const imageInfo = page.imageinfo?.[0];
    if (!imageInfo?.thumburl) continue;

    try {
      const response = await fetch(imageInfo.thumburl, {
        headers: {
          "User-Agent": "SmartCanteenStudentProject/1.0"
        }
      });

      if (!response.ok) continue;

      const mime = response.headers.get("content-type") || imageInfo.mime || "";
      const buffer = Buffer.from(await response.arrayBuffer());

      if (!isValidImage(buffer, mime)) continue;

      const hash = crypto
        .createHash("sha256")
        .update(buffer)
        .digest("hex");

      if (usedHashes.has(hash)) continue;

      usedHashes.add(hash);
      usedPageIds.add(String(page.pageid));

      return {
        buffer,
        extension: extensionFor(mime),
        sourceTitle: page.title,
        pageId: page.pageid
      };
    } catch (error) {
      // Try the next candidate.
    }
  }

  return null;
}

async function main() {
  fs.mkdirSync(imageFolder, { recursive: true });

  const dishes = getDishNames();
  const usedHashes = new Set();
  const usedPageIds = new Set();
  const failed = [];
  let downloaded = 0;

  console.log(`Found ${dishes.length} dish entries in seed.js.`);
  await connectDB();

  for (const dish of dishes) {
    const shop = await Shop.findOne({ slug: dish.slug });

    if (!shop) {
      failed.push(`${dish.slug} / ${dish.name}: shop not found in database`);
      console.log(`SKIPPED: ${dish.slug} / ${dish.name} (shop not found)`);
      continue;
    }

    const menuItem = await MenuItem.findOne({
      shopId: shop._id,
      name: dish.name
    });

    if (!menuItem) {
      failed.push(`${dish.slug} / ${dish.name}: menu item not found in database`);
      console.log(`SKIPPED: ${dish.name} (menu item not found)`);
      continue;
    }

    process.stdout.write(`Searching: ${dish.name} ... `);

    const image = await downloadUniqueImage(
      dish.name,
      usedHashes,
      usedPageIds
    );

    if (!image) {
      failed.push(`${dish.slug} / ${dish.name}: no unique usable image found`);
      console.log("NO UNIQUE IMAGE FOUND");
      await sleep(500);
      continue;
    }

    const filename = `${dish.slug}-${safeFileName(dish.name)}${image.extension}`;
    const filePath = path.join(imageFolder, filename);
    const publicPath = `/images/${filename}`;

    fs.writeFileSync(filePath, image.buffer);

    menuItem.image = publicPath;
    await menuItem.save();

    downloaded++;
    console.log(`SAVED ${publicPath}`);
    console.log(`  Commons result: ${image.sourceTitle}`);

    await sleep(500);
  }

  console.log("\n========== IMAGE DOWNLOAD REPORT ==========");
  console.log(`Dish entries found: ${dishes.length}`);
  console.log(`Images downloaded and assigned: ${downloaded}`);
  console.log(`Unresolved entries: ${failed.length}`);

  if (failed.length) {
    console.log("\nThese dishes need a manually selected image:");
    failed.forEach(item => console.log(`- ${item}`));
    fs.writeFileSync(
      path.join(__dirname, "image-download-failures.txt"),
      failed.join("\n")
    );
  } else {
    console.log("All dish entries received unique downloaded images.");
  }

  console.log("\nImage folder:", imageFolder);
  process.exit(0);
}

main().catch(error => {
  console.error("\nImage download failed:", error);
  process.exit(1);
});
