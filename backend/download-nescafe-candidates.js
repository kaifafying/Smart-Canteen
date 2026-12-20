
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const OUTPUT_DIR = path.join(__dirname, "image-review", "nescafe");
const API = "https://commons.wikimedia.org/w/api.php";

const dishes = [
  ["Cappuccino", "cappuccino coffee cup"],
  ["Cold Coffee", "iced cold coffee drink"],
  ["Masala Tea", "Indian masala chai tea"],
  ["Veg Sandwich", "vegetable sandwich"],
  ["Americano", "americano black coffee"],
  ["Cafe Latte", "cafe latte coffee"],
  ["Mocha", "mocha chocolate coffee"],
  ["Espresso", "espresso coffee cup"],
  ["Iced Americano", "iced americano coffee"],
  ["Vanilla Cold Coffee", "vanilla iced coffee"],
  ["Chocolate Cold Coffee", "chocolate iced coffee"],
  ["Hot Chocolate", "hot chocolate drink"],
  ["Green Tea", "green tea cup"],
  ["Ginger Tea", "ginger tea cup"],
  ["Lemon Tea", "lemon tea cup"],
  ["Cheese Sandwich", "grilled cheese sandwich"],
  ["Paneer Sandwich", "paneer sandwich Indian"],
  ["Veg Grilled Sandwich", "grilled vegetable sandwich"],
  ["Garlic Bread", "garlic bread slices"],
  ["Chocolate Muffin", "chocolate muffin"]
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function getJSON(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "SmartCanteenStudentProject/1.0 (image research)"
    }
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }

  return response.json();
}

function safeName(name) {
  return name.toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

async function searchImages(query) {
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    list: "search",
    srnamespace: "6",
    srlimit: "15",
    srsearch: `filetype:bitmap ${query}`
  });

  const data = await getJSON(`${API}?${params}`);
  return data.query?.search || [];
}

async function getImageInfo(pageIds) {
  if (!pageIds.length) return [];

  const params = new URLSearchParams({
    action: "query",
    format: "json",
    pageids: pageIds.join("|"),
    prop: "imageinfo",
    iiprop: "url|mime|size|extmetadata",
    iiurlwidth: "700"
  });

  const data = await getJSON(`${API}?${params}`);
  return Object.values(data.query?.pages || {});
}

async function downloadImage(url, destination) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "SmartCanteenStudentProject/1.0"
    }
  });

  if (!response.ok) {
    throw new Error(`Image download failed: ${response.status}`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());

  if (buffer.length < 5000) {
    throw new Error("Image file is too small");
  }

  fs.writeFileSync(destination, buffer);
  return buffer;
}

async function main() {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const usedHashes = new Set();
  const manifest = [];

  for (const [dish, query] of dishes) {
    console.log(`\nSearching: ${dish}`);

    try {
      const results = await searchImages(query);
      const pages = await getImageInfo(
        results.map(item => item.pageid)
      );

      let saved = 0;

      for (const page of pages) {
        if (saved >= 3) break;

        const info = page.imageinfo?.[0];
        if (!info || !info.thumburl) continue;

        if (!["image/jpeg", "image/png", "image/webp"].includes(info.mime)) {
          continue;
        }

        if (info.width < 400 || info.height < 300) continue;

        const title = page.title || "";
        if (/\.pdf$|\.svg$|\.gif$/i.test(title)) continue;

        const tempPath = path.join(OUTPUT_DIR, "temporary-image");

        try {
          const buffer = await downloadImage(info.thumburl, tempPath);

          const hash = crypto
            .createHash("sha256")
            .update(buffer)
            .digest("hex");

          if (usedHashes.has(hash)) {
            fs.unlinkSync(tempPath);
            continue;
          }

          usedHashes.add(hash);

          const extension = {
            "image/jpeg": ".jpg",
            "image/png": ".png",
            "image/webp": ".webp"
          }[info.mime];

          const filename = `${safeName(dish)}-${saved + 1}${extension}`;
          const destination = path.join(OUTPUT_DIR, filename);

          fs.renameSync(tempPath, destination);

          const metadata = info.extmetadata || {};

          manifest.push({
            dish,
            filename,
            title,
            source: info.descriptionurl,
            license: metadata.LicenseShortName?.value || "Check source",
            author: metadata.Artist?.value || "Not provided"
          });

          console.log(`  Saved candidate ${saved + 1}: ${filename}`);
          saved++;

        } catch (error) {
          if (fs.existsSync(tempPath)) {
            fs.unlinkSync(tempPath);
          }
          console.log(`  Candidate skipped: ${error.message}`);
        }
      }

      if (saved === 0) {
        console.log("  No suitable image candidates found.");
      }

    } catch (error) {
      console.log(`  Search failed: ${error.message}`);
    }

    await sleep(500);
  }

  fs.writeFileSync(
    path.join(OUTPUT_DIR, "manifest.json"),
    JSON.stringify(manifest, null, 2)
  );

  console.log("\n--------------------------------");
  console.log("Nescafe candidate download finished");
  console.log("Candidates saved:", manifest.length);
  console.log("Folder:", OUTPUT_DIR);
  console.log("MongoDB was NOT modified.");
  console.log("--------------------------------");
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
