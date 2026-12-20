require("dotenv").config();
const connectDB = require("./config/db");
const { Shop, MenuItem } = require("./models");

const img = {
  coffee: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=700&q=85",
  coldCoffee: "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=700&q=85",
  tea: "https://images.unsplash.com/photo-1571934811356-5cc061b6821f?auto=format&fit=crop&w=700&q=85",
  sandwich: "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=700&q=85",
  thali: "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=700&q=85",
  paneer: "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=700&q=85",
  rice: "https://images.unsplash.com/photo-1512058564366-18510be2db19?auto=format&fit=crop&w=700&q=85",
  burger: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=700&q=85",
  fries: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=700&q=85",
  wrap: "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?auto=format&fit=crop&w=700&q=85",
  shake: "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=700&q=85",
  juice: "https://images.unsplash.com/photo-1513558161293-cdad765edc91?auto=format&fit=crop&w=700&q=85",
  momos: "https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=700&q=85",
  pizza: "https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=700&q=85"
};

// Item-specific photographs prevent every item in a category from reusing one image.
// These are direct image URLs; category images remain as safe defaults for other dishes.
const dishImages = {
  "Classic Veg Burger": img.burger,
  "Cheese Burger": "https://cdn.uengage.io/uploads/6442/image-8518-1727616402.jpg",
  "Paneer Burger": "https://img-global.cpcdn.com/recipes/9e0c38b21ef05041/1200x630cq80/photo.jpg",
  "Aloo Tikki Burger": "https://b.zmtcdn.com/data/pictures/chains/2/21086512/618d8a014cda1a7c4fb1c14e2b2e3b59.jpeg",
  "Double Patty Burger": "https://snapcalorie-webflow-website.s3.us-east-2.amazonaws.com/media/food_pics_v2/medium/duplo_cheeseburguer.jpg",
  "Mango Shake": img.shake,
  "Chocolate Shake": "https://images.unsplash.com/photo-1624781748172-7151704a42b5?fm=jpg&ixid=M3wxMjA3fDB8MHxzZWFyY2h8MTJ8fG1pbGtzaGFrZXxlbnwwfHwwfHx8MA%3D%3D&ixlib=rb-4.0.3&q=60&w=3000",
  "Strawberry Shake": "https://assets.nextorder.co/menu-items/ls7Uju4VmXLUcbSwYYyE/generated_1781482052358.png",
  "Oreo Shake": "https://assets.softup.io/grc/public/categories/dfffdfae-62e1-45df-b3cd-aff8d2785c38.jpg",
  "Banana Shake": "https://sebplatform.api.groupe-seb.com/statics/8e49fede-9713-49d2-bf64-49363db676b2.jpg?fit=scale&w=1920",
  "Butterscotch Shake": "https://dms.mydukaan.io/original/jpeg/media/aa39dfc4-f883-46e6-8805-eff5ac3df051.png",
  "Tandoori Veg Momos": "https://media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto%2Cw_300%2Ch_300%2Ce_grayscale%2Cc_fit/FOOD_CATALOG/IMAGES/CMS/2025/9/28/b4e18ea8-bfed-42ce-bb37-ab6b4a182180_8423e412-d774-4986-bd96-5f9377282093.jpg",
  "Veg Fried Momos": "https://media-assets.swiggy.com/swiggy/image/upload/fl_lossy%2Cf_auto%2Cq_auto/FOOD_CATALOG/IMAGES/CMS/2024/9/4/5bfe9407-6955-4166-adad-ce8d1cdd98dd_582328aa-171b-4f49-8793-0b4226f8f9f1.jpg",
  "Chilli Momos": "https://cdn01.s4shops.com/skytabweb/uploads/9a522583-8aae-f011-8e61-6045bd84c55e/07ac147f-8dae-f011-8e61-6045bd84c55e.jpg",
  "North Indian Thali": "https://b.zmtcdn.com/data/pictures/chains/6/22049776/1752599959a4f4e702-2025-4d3b-a31c-83270b794aca.jpeg?crop=750%3A500%3B%2A%2C%2A&fit=around%7C750%3A500",
  "Sweet Lassi": "https://www.sharmispassions.com/wp-content/uploads/2023/08/sweet-lassi3.jpg"
};


const shops = [
  { name: "Nescafe", slug: "nescafe", description: "Coffee | Tea | Sandwiches | Quick Bites", image: img.coffee, tokenPrefix: "NC", openingHours: "8:00 AM â€“ 6:00 PM" },
  { name: "Rajwadi", slug: "rajwadi", description: "North Indian | Thalis | Homestyle Meals", image: img.thali, tokenPrefix: "RJ", openingHours: "9:00 AM â€“ 6:00 PM" },
  { name: "Happiness", slug: "happiness", description: "Burgers | Pizza | Wraps | Comfort Food", image: img.burger, tokenPrefix: "HP", openingHours: "10:00 AM â€“ 7:00 PM" },
  { name: "Momos Adda", slug: "momos-adda", description: "Steamed | Fried | Tandoori Momos & More", image: img.momos, tokenPrefix: "MA", openingHours: "10:00 AM â€“ 7:00 PM" },
  { name: "Beverage", slug: "beverage", description: "Shakes | Juices | Refreshing Drinks", image: "https://fuddo.in/assets/images/data/the-juice-bar-tirupati.jpg", tokenPrefix: "BV", openingHours: "9:00 AM – 6:00 PM" }
];

// Each shop has 20+ menu choices. Existing items are kept; missing items are added by name.
const menus = {
  nescafe: [
    ["Cappuccino","Rich espresso with steamed milk","Hot Beverages",90,img.coffee],["Cold Coffee","Chilled creamy coffee","Cold Beverages",100,img.coldCoffee],["Masala Tea","Indian spiced milk tea","Hot Beverages",25,img.tea],["Veg Sandwich","Grilled vegetable sandwich","Snacks",60,img.sandwich],["Americano","Bold espresso with hot water","Hot Beverages",75,img.coffee],["Cafe Latte","Espresso with silky milk","Hot Beverages",95,img.coffee],["Mocha","Coffee with chocolate flavour","Hot Beverages",110,img.coffee],["Espresso","Strong single-shot coffee","Hot Beverages",60,img.coffee],["Iced Americano","Chilled black coffee","Cold Beverages",85,img.coldCoffee],["Vanilla Cold Coffee","Cold coffee with vanilla","Cold Beverages",120,img.coldCoffee],["Chocolate Cold Coffee","Chocolate blended coffee","Cold Beverages",125,img.coldCoffee],["Hot Chocolate","Warm rich cocoa drink","Hot Beverages",100,img.shake],["Green Tea","Light and soothing green tea","Hot Beverages",35,img.tea],["Ginger Tea","Fresh ginger infused tea","Hot Beverages",30,img.tea],["Lemon Tea","Refreshing lemon tea","Hot Beverages",30,img.tea],["Cheese Sandwich","Toasted sandwich with cheese","Snacks",80,img.sandwich],["Paneer Sandwich","Paneer and vegetables in bread","Snacks",95,img.sandwich],["Veg Grilled Sandwich","Crispy grilled vegetable sandwich","Snacks",75,img.sandwich],["Garlic Bread","Toasted bread with garlic butter","Snacks",85,img.sandwich],["Chocolate Muffin","Soft chocolate muffin","Bakery",55,img.shake]
  ],
  rajwadi: [
    ["North Indian Thali","A wholesome traditional meal","Meals",150,img.thali],["Paneer Thali","Paneer curry with rice and roti","Meals",170,img.paneer],["Dal Rice","Comforting dal with steamed rice","Meals",80,img.rice],["Roti Sabzi","Fresh roti with seasonal sabzi","Meals",90,img.thali],["Chole Bhature","Spiced chickpeas with fluffy bhature","Meals",110,img.thali],["Rajma Chawal","Kidney beans curry with rice","Meals",100,img.rice],["Kadhi Chawal","Yogurt curry served with rice","Meals",90,img.rice],["Jeera Rice","Fragrant cumin rice","Rice",75,img.rice],["Veg Pulao","Seasonal vegetable pulao","Rice",100,img.rice],["Paneer Butter Masala","Paneer in creamy tomato gravy","Main Course",140,img.paneer],["Shahi Paneer","Rich paneer curry","Main Course",150,img.paneer],["Dal Tadka","Yellow lentils with tadka","Main Course",95,img.thali],["Mix Veg","Seasonal vegetables in gravy","Main Course",110,img.thali],["Aloo Paratha","Stuffed potato paratha with curd","Breakfast",65,img.thali],["Paneer Paratha","Stuffed paneer paratha","Breakfast",85,img.paneer],["Plain Roti","Freshly prepared tandoori roti","Breads",15,img.thali],["Butter Roti","Roti brushed with butter","Breads",20,img.thali],["Butter Naan","Soft butter naan","Breads",35,img.thali],["Veg Raita","Cooling yogurt with vegetables","Sides",45,img.thali],["Gulab Jamun","Soft milk-solid dessert","Desserts",40,img.shake]
  ],
  happiness: [
    ["Classic Veg Burger","Crispy vegetable patty burger","Burgers",75,img.burger],["Cheese Burger","Burger with melted cheese","Burgers",95,img.burger],["Paneer Burger","Spiced paneer patty burger","Burgers",110,img.burger],["French Fries","Golden crispy fries","Sides",60,img.fries],["Peri Peri Fries","Fries tossed in peri peri seasoning","Sides",75,img.fries],["Cheese Fries","Fries topped with cheese sauce","Sides",95,img.fries],["Veg Wrap","Fresh vegetable wrap","Wraps",80,img.wrap],["Paneer Wrap","Paneer tikka in a soft wrap","Wraps",110,img.wrap],["Aloo Tikki Burger","Indian-style potato patty burger","Burgers",70,img.burger],["Double Patty Burger","Two crispy patties with sauce","Burgers",125,img.burger],["Margherita Pizza","Classic cheese and tomato pizza","Pizza",130,img.pizza],["Farmhouse Pizza","Vegetables and cheese pizza","Pizza",160,img.pizza],["Corn Cheese Pizza","Sweet corn with cheese","Pizza",150,img.pizza],["Garlic Bread","Toasted garlic bread","Sides",85,img.sandwich],["Cheese Garlic Bread","Garlic bread topped with cheese","Sides",110,img.sandwich],["Veg Grilled Sandwich","Grilled vegetable sandwich","Sandwiches",75,img.sandwich],["Cheese Sandwich","Cheese toasted sandwich","Sandwiches",90,img.sandwich],["Masala Maggi","Classic masala noodles","Quick Bites",55,img.wrap],["Cheese Maggi","Maggi with melted cheese","Quick Bites",75,img.wrap],["Veg Nuggets","Crispy vegetable nuggets","Sides",85,img.fries]
  ],
  "momos-adda": [
    ["Veg Steamed Momos","Classic steamed vegetable momos","Steamed Momos",70,img.momos],["Paneer Steamed Momos","Steamed momos with paneer filling","Steamed Momos",90,img.momos],["Corn Cheese Momos","Sweet corn and cheese filling","Steamed Momos",100,img.momos],["Veg Fried Momos","Crispy fried vegetable momos","Fried Momos",85,img.momos],["Paneer Fried Momos","Crispy paneer momos","Fried Momos",105,img.momos],["Kurkure Momos","Crunchy coated momos","Special Momos",120,img.momos],["Peri Peri Momos","Momos tossed in peri peri spice","Special Momos",110,img.momos],["Tandoori Veg Momos","Smoky tandoori-style momos","Tandoori Momos",120,img.momos],["Tandoori Paneer Momos","Paneer momos with tandoori masala","Tandoori Momos",140,img.momos],["Afghani Momos","Creamy mildly spiced momos","Special Momos",140,img.momos],["Chilli Momos","Momos tossed in chilli sauce","Special Momos",115,img.momos],["Schezwan Momos","Spicy schezwan-style momos","Special Momos",110,img.momos],["Gravy Momos","Momos served in spicy gravy","Special Momos",130,img.momos],["Momos Platter","Assorted steamed and fried momos","Combos",180,img.momos],["Mini Momos","Small bite-sized vegetable momos","Steamed Momos",60,img.momos],["Veg Spring Roll","Crispy vegetable spring rolls","Sides",75,img.wrap],["Chilli Potato","Crispy potato in chilli sauce","Sides",90,img.fries],["Honey Chilli Potato","Crispy potato in sweet-spicy sauce","Sides",100,img.fries],["Masala Noodles","Street-style spicy noodles","Quick Bites",70,img.wrap],["Cold Drink","Chilled soft drink","Beverages",40,img.juice]
  ],
  beverage: [
    ["Mango Shake","Thick mango milkshake","Shakes",90,img.shake],["Chocolate Shake","Creamy chocolate shake","Shakes",100,img.shake],["Fresh Lime Juice","Refreshing lime drink","Juices",45,img.juice],["Cold Drinks","Chilled bottled soft drink","Cold Drinks",40,img.juice],["Strawberry Shake","Sweet strawberry milkshake","Shakes",100,img.shake],["Oreo Shake","Cookies blended with chilled milk","Shakes",120,img.shake],["Banana Shake","Fresh banana milkshake","Shakes",80,img.shake],["Butterscotch Shake","Butterscotch flavoured shake","Shakes",110,img.shake],["Mango Lassi","Thick sweet mango yogurt drink","Lassi",80,img.juice],["Sweet Lassi","Chilled sweet yogurt drink","Lassi",60,img.juice],["Salted Lassi","Refreshing salted yogurt drink","Lassi",55,img.juice],["Watermelon Juice","Fresh watermelon juice","Juices",60,img.juice],["Orange Juice","Fresh orange juice","Juices",70,img.juice],["Pineapple Juice","Tropical pineapple juice","Juices",70,img.juice],["Mosambi Juice","Fresh sweet lime juice","Juices",65,img.juice],["Lemon Soda","Fizzy lemon refresher","Coolers",50,img.juice],["Mint Mojito","Mint and lime cooler","Coolers",75,img.juice],["Cold Coffee","Chilled coffee drink","Cold Beverages",90,img.coldCoffee],["Iced Tea","Chilled lemon iced tea","Coolers",60,img.tea],["Mineral Water","Packaged drinking water","Cold Drinks",20,img.juice]
  ]
};

async function seedDatabase() {
  await connectDB();

  // Archive the old Fastfood shop(s) rather than deleting historical orders.
  await Shop.updateMany({ $or: [{ name: { $regex: /fast[\s-]?food/i } }, { slug: { $regex: /fast-?food/i } }] }, { $set: { isActive: false } });

  for (const data of shops) {
    let shop = await Shop.findOne({ slug: data.slug });
    if (!shop) shop = await Shop.findOne({ name: data.name });
    if (shop) {
      Object.assign(shop, data, { isActive: true });
      if (shop.isOpen == null) shop.isOpen = true;
      await shop.save();
    } else {
      shop = await Shop.create({ ...data, isActive: true, isOpen: true });
    }

    for (const [name, description, category, price, defaultImage] of menus[data.slug]) {
      const image = dishImages[name] || defaultImage;
      const existing = await MenuItem.findOne({ shopId: shop._id, name });
      if (!existing) {
        await MenuItem.create({ shopId: shop._id, name, description, category, price, image, isVeg: true, isAvailable: true });
      } else {
        existing.image = image;
        if (existing.isAvailable == null) existing.isAvailable = true;
        await existing.save();
      }
    }

    const count = await MenuItem.countDocuments({ shopId: shop._id, isAvailable: { $ne: false } });
    console.log(`${shop.name}: ${count} available menu items`);
  }

  const active = await Shop.find({ isActive: { $ne: false } }).select("name").sort("name");
  console.log("Active shops:", active.map(s => s.name).join(", "));
  console.log("Seed complete. Old Fastfood shop(s) archived; existing orders preserved.");
  process.exit(0);
}

seedDatabase().catch(error => {
  console.error("Seeding failed:", error);
  process.exit(1);
});


