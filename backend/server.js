
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const connectDB = require("./config/db");
const {
  User,
  Shop,
  MenuItem,
  Order,
  Notification,
  Message
} = require("./models");

const { protect, allow } = require("./middleware/auth");

const app = express();

// ==========================================
// MIDDLEWARE
// ==========================================

app.use(cors({
  origin: process.env.CLIENT_URL
    ? process.env.CLIENT_URL.split(",")
    : true
}));

app.use(express.json({ limit: "1mb" }));

// ==========================================
// NTFY PHONE NOTIFICATIONS
// ==========================================

async function sendPhoneNotification(title, message) {
  const topic = process.env.NTFY_TOPIC;

  if (!topic) {
    console.log("NTFY_TOPIC not configured. Skipping phone notification.");
    return;
  }

  try {
    const response = await fetch(
      `https://ntfy.sh/${encodeURIComponent(topic)}`,
      {
        method: "POST",
        headers: {
          Title: title,
          Priority: "high",
          Tags: "bell"
        },
        body: message
      }
    );

    if (!response.ok) {
      console.error("ntfy notification failed:", await response.text());
      return;
    }

    console.log("Phone notification sent:", title);

  } catch (error) {
    console.error("Phone notification error:", error.message);
  }
}

// ==========================================
// BASIC
// ==========================================

app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    service: "Smart Canteen API"
  });
});

function makeToken(user) {
  return jwt.sign(
    {
      id: user._id,
      role: user.role
    },
    process.env.JWT_SECRET,
    {
      expiresIn: "7d"
    }
  );
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    rollNumber: user.rollNumber || "",
    role: user.role,
    shopId: user.shopId
  };
}

// ==========================================
// ORDER ACCESS HELPER
// ==========================================

async function getAccessibleOrder(orderId, user) {
  if (!mongoose.isValidObjectId(orderId)) {
    return null;
  }

  const order = await Order.findById(orderId);

  if (!order) {
    return null;
  }

  const isStudent =
    user.role === "student" &&
    String(order.studentId) === String(user._id);

  const isAssignedStaff =
    user.role === "staff" &&
    String(order.shopId) === String(user.shopId);

  const isAdmin = user.role === "admin";

  return isStudent || isAssignedStaff || isAdmin
    ? order
    : null;
}

// ==========================================
// AUTHENTICATION
// ==========================================

// STUDENT REGISTRATION

app.post("/api/auth/register", async (req, res) => {
  try {
    const {
      name,
      phone,
      rollNumber,
      email,
      password,
      confirmPassword
    } = req.body;

    if (!name || !phone || !rollNumber || !email || !password) {
      return res.status(400).json({
        message: "Please complete all required fields."
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters."
      });
    }

    if (
      confirmPassword !== undefined &&
      password !== confirmPassword
    ) {
      return res.status(400).json({
        message: "Passwords do not match."
      });
    }

    const normalized = email.toLowerCase().trim();
    const normalizedRoll = String(rollNumber).trim().toUpperCase();

    if (!/^[A-Z0-9-]{2,20}$/.test(normalizedRoll)) {
      return res.status(400).json({
        message: "Enter a valid roll number (2–20 letters, numbers or hyphens)."
      });
    }

    if (await User.findOne({ rollNumber: normalizedRoll })) {
      return res.status(409).json({
        message: "This roll number is already registered."
      });
    }

    if (await User.findOne({ email: normalized })) {
      return res.status(409).json({
        message: "An account with this email already exists."
      });
    }

    const user = await User.create({
      name,
      phone,
      rollNumber: normalizedRoll,
      email: normalized,
      password: await bcrypt.hash(password, 12),
      role: "student",
      shopId: null
    });

    res.status(201).json({
      token: makeToken(user),
      user: publicUser(user)
    });

  } catch (e) {
    console.error("REGISTRATION ERROR:", e);

    res.status(500).json({
      message: "Registration failed.",
      error: e.message
    });
  }
});

// LOGIN

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const loginType = req.body.loginType || "user";

    if (!["user", "staff"].includes(loginType)) {
      return res.status(400).json({
        message: "Invalid login type."
      });
    }

    if (!email || !password) {
      return res.status(400).json({
        message: "Please enter your email and password."
      });
    }

    const user = await User.findOne({
      email: String(email).toLowerCase().trim()
    }).select("+password");

    if (
      !user ||
      !(await bcrypt.compare(password, user.password))
    ) {
      return res.status(401).json({
        message: "Incorrect email or password."
      });
    }

    const validRole =
      loginType === "user"
        ? user.role === "student"
        : ["staff", "admin"].includes(user.role);

    if (!validRole) {
      return res.status(403).json({
        message:
          loginType === "user"
            ? "This is a staff account. Please use Staff Login."
            : "This is a student account. Please use User Login."
      });
    }

    res.json({
      token: makeToken(user),
      user: publicUser(user)
    });

  } catch (e) {
    console.error("LOGIN ERROR:", e);

    res.status(500).json({
      message: "Login failed."
    });
  }
});

// CURRENT LOGGED-IN USER

app.get("/api/auth/me", protect, (req, res) => {
  res.json({
    user: publicUser(req.user)
  });
});

// ==========================================
// SHOPS AND MENU
// ==========================================

app.get("/api/shops", async (req, res) => {
  const shops = await Shop.find({
    isActive: { $ne: false }
  }).sort({ name: 1 });

  res.json(shops);
});

app.get("/api/shops/:id", async (req, res) => {
  const shop = await Shop.findOne({
    _id: req.params.id,
    isActive: { $ne: false }
  });

  if (!shop) {
    return res.status(404).json({
      message: "Shop not found."
    });
  }

  res.json(shop);
});

app.get("/api/menu/:shopId", async (req, res) => {
  const shop = await Shop.findOne({
    _id: req.params.shopId,
    isActive: { $ne: false }
  });

  if (!shop) {
    return res.status(404).json({
      message: "Shop not found."
    });
  }

  const items = await MenuItem.find({
    shopId: req.params.shopId,
    isAvailable: { $ne: false }
  }).sort({
    category: 1,
    name: 1
  });

  res.json(items);
});

// ==========================================
// PLACE ORDER
// ==========================================

app.post("/api/orders", protect, allow("student"), async (req, res) => {
  let savedOrder = null;

  try {
    const { shopId, items } = req.body || {};

    if (!shopId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        message: "Your cart is empty. Add at least one item."
      });
    }

    if (!mongoose.isValidObjectId(shopId)) {
      return res.status(400).json({
        message: "Invalid shop. Refresh the page and try again."
      });
    }

    if (!req.user?._id) {
      return res.status(401).json({
        message: "Your login session is invalid. Please log in again."
      });
    }

    const shop = await Shop.findOne({
      _id: shopId,
      isActive: { $ne: false }
    });

    if (!shop) {
      return res.status(404).json({
        message: "This shop is unavailable."
      });
    }

    if (shop.isOpen === false) {
      return res.status(400).json({
        message: "This shop is currently closed."
      });
    }

    const requested = [];

    for (const line of items) {
      if (!line || !mongoose.isValidObjectId(line.menuItemId)) {
        return res.status(400).json({
          message: "Your cart contains an invalid item. Reopen the menu and add it again."
        });
      }

      const quantity = Number(line.quantity);

      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 20
      ) {
        return res.status(400).json({
          message: "Each item quantity must be between 1 and 20."
        });
      }

      requested.push({
        menuItemId: String(line.menuItemId),
        quantity
      });
    }

    const uniqueIds = [
      ...new Set(requested.map(line => line.menuItemId))
    ];

    const menuItems = await MenuItem.find({
      _id: { $in: uniqueIds },
      shopId,
      isAvailable: { $ne: false }
    });

    const menuById = new Map(
      menuItems.map(item => [String(item._id), item])
    );

    if (menuById.size !== uniqueIds.length) {
      return res.status(400).json({
        message: "One or more items are unavailable or belong to another shop. Refresh your cart."
      });
    }

    let total = 0;

    const validatedItems = requested.map(line => {
      const menu = menuById.get(line.menuItemId);
      const price = Number(menu.price);

      if (!Number.isFinite(price) || price <= 0) {
        throw new Error(`Invalid price configured for ${menu.name}.`);
      }

      total += price * line.quantity;

      return {
        menuItemId: menu._id,
        name: menu.name,
        price,
        quantity: line.quantity,
        image: menu.image || ""
      };
    });

    const token =
      `${shop.tokenPrefix || "SC"}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const order = new Order({
      studentId: req.user._id,
      shopId: shop._id,
      items: validatedItems,
      subtotal: total,
      total,
      paymentMethod: "cash_at_pickup",
      token,
      status: "Pending",
      statusTimes: new Map([
        ["Pending", new Date()]
      ])
    });

    savedOrder = await order.save();

    try {
      const staff = await User.find({
        role: "staff",
        shopId: shop._id
      }).select("_id");

      const notifications = [
        {
          userId: req.user._id,
          orderId: savedOrder._id,
          message: `Your order ${token} has been placed.`
        },
        ...staff.map(member => ({
          userId: member._id,
          orderId: savedOrder._id,
          message: `New order ${token} received.`
        }))
      ];

      await Notification.insertMany(
        notifications,
        { ordered: false }
      );

    } catch (notificationError) {
      console.error(
        "In-app notification error:",
        notificationError.message
      );
    }

    await sendPhoneNotification(
      "New Smart Canteen Order!",
      `A new order has been placed.

Student: ${req.user.name}
Roll Number: ${req.user.rollNumber || "Not available"}
Shop: ${shop.name}
Order Token: ${token}
Amount: Rs. ${total}
Status: Pending`
    );

    return res.status(201).json(savedOrder);

  } catch (e) {
    console.error("PLACE ORDER ERROR:", e.stack || e);

    if (savedOrder) {
      return res.status(201).json(savedOrder);
    }

    return res.status(500).json({
      message: "Could not save your order. Please check the server log for PLACE ORDER ERROR.",
      error: e.message,
      code: e.code || "ORDER_CREATE_FAILED"
    });
  }
});

// ==========================================
// STUDENT ORDER HISTORY
// ==========================================

app.get("/api/orders/mine", protect, allow("student"), async (req, res) => {
  const orders = await Order.find({
    studentId: req.user._id
  })
    .populate("shopId", "name")
    .sort({ createdAt: -1 });

  res.json(orders);
});

// ==========================================
// STUDENT CANCEL ORDER
// ==========================================

app.patch("/api/orders/:id/cancel", protect, allow("student"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid order ID."
      });
    }

    const order = await Order.findOne({
      _id: req.params.id,
      studentId: req.user._id
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found."
      });
    }

    if (order.status !== "Pending") {
      return res.status(400).json({
        message: "Only pending orders can be cancelled."
      });
    }

    order.status = "Cancelled";
    order.statusTimes.set("Cancelled", new Date());
    order.rejectionReason = "Cancelled by student.";

    await order.save();

    // Create an order cancellation chat event for the assigned staff.
    try {
      const staff = await User.find({
        role: "staff",
        shopId: order.shopId
      }).select("_id");

      if (staff.length) {
        await Message.insertMany(
          staff.map(member => ({
            orderId: order._id,
            senderId: req.user._id,
            receiverId: member._id,
            message: `The student cancelled order ${order.token}.`,
            messageType: "order_cancelled"
          }))
        );
      }

    } catch (messageError) {
      console.error("Student cancellation chat event error:", messageError.message);
    }

    const shop = await Shop.findById(order.shopId);

    try {
      const staff = await User.find({
        role: "staff",
        shopId: order.shopId
      }).select("_id");

      const notifications = [
        {
          userId: req.user._id,
          orderId: order._id,
          message: `Your order ${order.token} has been cancelled.`
        },
        ...staff.map(member => ({
          userId: member._id,
          orderId: order._id,
          message: `Order ${order.token} was cancelled by the student.`
        }))
      ];

      await Notification.insertMany(
        notifications,
        { ordered: false }
      );

    } catch (error) {
      console.error(
        "Cancellation notification error:",
        error.message
      );
    }

    await sendPhoneNotification(
      "Order Cancelled!",
      `A student has cancelled an order.

Student: ${req.user.name}
Roll Number: ${req.user.rollNumber || "Not available"}
Shop: ${shop?.name || "Unknown"}
Order Token: ${order.token}
Amount: Rs. ${order.total}
Cancelled by: Student`
    );

    res.json({
      message: "Order cancelled successfully.",
      order
    });

  } catch (error) {
    console.error("CANCEL ORDER ERROR:", error);

    res.status(500).json({
      message: "Could not cancel order."
    });
  }
});

// ==========================================
// STAFF ORDERS
// ==========================================

app.get("/api/orders/staff", protect, allow("staff", "admin"), async (req, res) => {
  const filter = req.user.role === "admin"
    ? {}
    : { shopId: req.user.shopId };

  const orders = await Order.find(filter)
    .populate("shopId", "name")
    .populate("studentId", "name phone rollNumber")
    .sort({ createdAt: -1 });

  res.json(orders);
});

// ==========================================
// SINGLE ORDER DETAILS
// ==========================================

app.get("/api/orders/:id", protect, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      message: "Invalid order ID."
    });
  }

  const order = await Order.findById(req.params.id)
    .populate("shopId", "name")
    .populate("studentId", "name");

  if (!order) {
    return res.status(404).json({
      message: "Order not found."
    });
  }

  const permitted =
    req.user.role === "admin" ||
    String(order.studentId._id) === String(req.user._id) ||
    (
      req.user.role === "staff" &&
      String(req.user.shopId) === String(order.shopId._id)
    );

  if (!permitted) {
    return res.status(403).json({
      message: "You cannot view this order."
    });
  }

  res.json(order);
});

// ==========================================
// STAFF UPDATE ORDER STATUS
// ==========================================

app.patch("/api/orders/:id/status", protect, allow("staff", "admin"), async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid order ID."
      });
    }

    const allowedStatuses = [
      "Accepted",
      "Preparing",
      "Ready for Pickup",
      "Completed",
      "Cancelled"
    ];

    const { status, rejectionReason } = req.body;

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid status."
      });
    }

    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        message: "Order not found."
      });
    }

    if (
      req.user.role === "staff" &&
      String(req.user.shopId) !== String(order.shopId)
    ) {
      return res.status(403).json({
        message: "This order belongs to another shop."
      });
    }

    const transitions = {
      Pending: ["Accepted", "Cancelled"],
      Accepted: ["Preparing", "Cancelled"],
      Preparing: ["Ready for Pickup", "Cancelled"],
      "Ready for Pickup": ["Completed"],
      Completed: [],
      Cancelled: []
    };

    if (!transitions[order.status]?.includes(status)) {
      return res.status(400).json({
        message: `Cannot move an order from ${order.status} to ${status}.`
      });
    }

    order.status = status;
    order.statusTimes.set(status, new Date());

    if (status === "Cancelled") {
      order.rejectionReason =
        rejectionReason || "Cancelled by canteen staff.";
    }

    await order.save();

    // Automatic chat messages for important order updates.
    if (
      status === "Ready for Pickup" ||
      status === "Cancelled"
    ) {
      try {
        await Message.create({
          orderId: order._id,
          senderId: req.user._id,
          receiverId: order.studentId,
          message:
            status === "Ready for Pickup"
              ? "Your order is ready for pickup! Please collect it from the canteen."
              : `Your order has been cancelled. ${order.rejectionReason || ""}`,
          messageType:
            status === "Ready for Pickup"
              ? "order_ready"
              : "order_cancelled"
        });

      } catch (messageError) {
        console.error("Automatic order message error:", messageError.message);
      }
    }

    await Notification.create({
      userId: order.studentId,
      orderId: order._id,
      message: `Order ${order.token}: ${status}.`
    });

    if (
      status === "Ready for Pickup" ||
      status === "Cancelled"
    ) {
      const shop = await Shop.findById(order.shopId);
      const student = await User.findById(order.studentId);

      await sendPhoneNotification(
        status === "Ready for Pickup"
          ? "Order Ready for Pickup!"
          : "Order Cancelled by Canteen!",
        `Order update.

Student: ${student?.name || "Unknown"}
Roll Number: ${student?.rollNumber || "Not available"}
Shop: ${shop?.name || "Unknown"}
Order Token: ${order.token}
Amount: Rs. ${order.total}
New Status: ${status}`
      );
    }

    res.json(
      await Order.findById(order._id)
        .populate("shopId", "name")
    );

  } catch (error) {
    console.error("UPDATE ORDER STATUS ERROR:", error);

    res.status(500).json({
      message: "Could not update order status."
    });
  }
});

// ==========================================
// ORDER-BASED MESSAGING
// ==========================================

// GET ORDER CONVERSATION

app.get("/api/messages/:orderId", protect, async (req, res) => {
  try {
    const order = await getAccessibleOrder(
      req.params.orderId,
      req.user
    );

    if (!order) {
      return res.status(404).json({
        message: "Order not found or access denied."
      });
    }

    // Mark received messages as read before returning the conversation.
    await Message.updateMany(
      {
        orderId: order._id,
        receiverId: req.user._id,
        isRead: false
      },
      {
        $set: { isRead: true }
      }
    );

    const messages = await Message.find({
      orderId: order._id
    })
      .populate("senderId", "name role")
      .populate("receiverId", "name role")
      .sort({ createdAt: 1 });

    res.json(messages);

  } catch (error) {
    console.error("FETCH MESSAGES ERROR:", error);

    res.status(500).json({
      message: "Could not load conversation."
    });
  }
});

// SEND MESSAGE

app.post("/api/messages/:orderId", protect, async (req, res) => {
  try {
    const order = await getAccessibleOrder(
      req.params.orderId,
      req.user
    );

    if (!order) {
      return res.status(404).json({
        message: "Order not found or access denied."
      });
    }

    const messageText = String(
      req.body.message || ""
    ).trim();

    if (!messageText) {
      return res.status(400).json({
        message: "Message cannot be empty."
      });
    }

    if (messageText.length > 1000) {
      return res.status(400).json({
        message: "Message cannot exceed 1000 characters."
      });
    }

    if (["Completed", "Cancelled"].includes(order.status)) {
      return res.status(400).json({
        message: "Messaging is closed for this order."
      });
    }

    let receiverId;

    if (req.user.role === "student") {
      const staff = await User.findOne({
        role: "staff",
        shopId: order.shopId
      }).select("_id");

      if (!staff) {
        return res.status(400).json({
          message: "No staff member is currently assigned to this shop."
        });
      }

      receiverId = staff._id;

    } else if (
      req.user.role === "staff" ||
      req.user.role === "admin"
    ) {
      receiverId = order.studentId;

    } else {
      return res.status(403).json({
        message: "You cannot send messages."
      });
    }

    const message = await Message.create({
      orderId: order._id,
      senderId: req.user._id,
      receiverId,
      message: messageText,
      messageType: "text"
    });

    const populatedMessage = await Message.findById(message._id)
      .populate("senderId", "name role")
      .populate("receiverId", "name role");

    res.status(201).json(populatedMessage);

  } catch (error) {
    console.error("SEND MESSAGE ERROR:", error);

    res.status(500).json({
      message: "Could not send message."
    });
  }
});

// MARK MESSAGE AS READ

app.patch("/api/messages/:id/read", protect, async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid message ID."
      });
    }

    const message = await Message.findById(req.params.id);

    if (!message) {
      return res.status(404).json({
        message: "Message not found."
      });
    }

    const order = await getAccessibleOrder(
      message.orderId,
      req.user
    );

    if (
      !order ||
      String(message.receiverId) !== String(req.user._id)
    ) {
      return res.status(403).json({
        message: "You cannot mark this message as read."
      });
    }

    message.isRead = true;
    await message.save();

    res.json({
      message: "Message marked as read."
    });

  } catch (error) {
    console.error("MARK MESSAGE READ ERROR:", error);

    res.status(500).json({
      message: "Could not update message."
    });
  }
});

// UNREAD MESSAGE COUNT

app.get("/api/messages/unread/count", protect, async (req, res) => {
  try {
    const count = await Message.countDocuments({
      receiverId: req.user._id,
      isRead: false
    });

    res.json({ count });

  } catch (error) {
    console.error("UNREAD COUNT ERROR:", error);

    res.status(500).json({
      message: "Could not fetch unread count."
    });
  }
});

// ==========================================
// IN-APP NOTIFICATIONS
// ==========================================

app.get("/api/notifications", protect, async (req, res) => {
  res.json(
    await Notification.find({
      userId: req.user._id
    })
      .sort({ createdAt: -1 })
      .limit(50)
  );
});

app.patch("/api/notifications/:id/read", protect, async (req, res) => {
  const n = await Notification.findOneAndUpdate(
    {
      _id: req.params.id,
      userId: req.user._id
    },
    {
      isRead: true
    },
    {
      new: true
    }
  );

  if (!n) {
    return res.status(404).json({
      message: "Notification not found."
    });
  }

  res.json(n);
});

// ==========================================
// STAFF MENU MANAGEMENT
// ==========================================

app.post("/api/menu", protect, allow("staff", "admin"), async (req, res) => {
  const {
    shopId,
    name,
    description,
    category,
    price,
    image,
    isVeg
  } = req.body;

  if (!shopId || !mongoose.isValidObjectId(shopId)) {
    return res.status(400).json({
      message: "A valid shop is required."
    });
  }

  if (
    req.user.role === "staff" &&
    String(req.user.shopId) !== String(shopId)
  ) {
    return res.status(403).json({
      message: "You can only manage your assigned shop."
    });
  }

  const shop = await Shop.findById(shopId);

  if (!shop) {
    return res.status(404).json({
      message: "Shop not found."
    });
  }

  const item = await MenuItem.create({
    shopId,
    name,
    description,
    category,
    price,
    image,
    isVeg
  });

  res.status(201).json(item);
});

app.patch("/api/menu/item/:id", protect, allow("staff", "admin"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      message: "Invalid menu item ID."
    });
  }

  const item = await MenuItem.findById(req.params.id);

  if (!item) {
    return res.status(404).json({
      message: "Menu item not found."
    });
  }

  if (
    req.user.role === "staff" &&
    String(req.user.shopId) !== String(item.shopId)
  ) {
    return res.status(403).json({
      message: "You can only manage your assigned shop."
    });
  }

  const fields = [
    "name",
    "description",
    "category",
    "price",
    "image",
    "isVeg",
    "isAvailable"
  ];

  fields.forEach(key => {
    if (req.body[key] !== undefined) {
      item[key] = req.body[key];
    }
  });

  await item.save();

  res.json(item);
});

app.delete("/api/menu/item/:id", protect, allow("staff", "admin"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      message: "Invalid menu item ID."
    });
  }

  const item = await MenuItem.findById(req.params.id);

  if (!item) {
    return res.status(404).json({
      message: "Menu item not found."
    });
  }

  if (
    req.user.role === "staff" &&
    String(req.user.shopId) !== String(item.shopId)
  ) {
    return res.status(403).json({
      message: "You can only manage your assigned shop."
    });
  }

  await item.deleteOne();

  res.json({
    message: "Menu item deleted."
  });
});

// ==========================================
// ADMIN MANAGEMENT
// ==========================================

// GET ALL USERS

app.get("/api/admin/users", protect, allow("admin"), async (req, res) => {
  res.json(
    await User.find()
      .select("-password")
      .populate("shopId", "name")
      .sort({ createdAt: -1 })
  );
});

// UPDATE USER ROLE / SHOP ASSIGNMENT

app.patch("/api/admin/users/:id", protect, allow("admin"), async (req, res) => {
  try {
    const { role, shopId } = req.body;

    if (!["student", "staff", "admin"].includes(role)) {
      return res.status(400).json({
        message: "Invalid role."
      });
    }

    if (
      role === "staff" &&
      (!shopId || !mongoose.isValidObjectId(shopId))
    ) {
      return res.status(400).json({
        message: "A valid shop must be assigned to staff."
      });
    }

    if (role === "staff") {
      const shop = await Shop.findById(shopId);

      if (!shop) {
        return res.status(404).json({
          message: "Shop not found."
        });
      }
    }

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid user ID."
      });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      {
        role,
        shopId: role === "staff" ? shopId : null
      },
      {
        new: true,
        runValidators: true
      }
    ).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found."
      });
    }

    res.json(user);

  } catch (error) {
    console.error("ADMIN USER UPDATE ERROR:", error);

    res.status(500).json({
      message: "Could not update user."
    });
  }
});

// CREATE SHOP

app.post("/api/admin/shops", protect, allow("admin"), async (req, res) => {
  res.status(201).json(
    await Shop.create(req.body)
  );
});

// UPDATE SHOP

app.patch("/api/admin/shops/:id", protect, allow("admin"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      message: "Invalid shop ID."
    });
  }

  const shop = await Shop.findByIdAndUpdate(
    req.params.id,
    req.body,
    {
      new: true,
      runValidators: true
    }
  );

  if (!shop) {
    return res.status(404).json({
      message: "Shop not found."
    });
  }

  res.json(shop);
});

// ARCHIVE SHOP

app.delete("/api/admin/shops/:id", protect, allow("admin"), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      message: "Invalid shop ID."
    });
  }

  const shop = await Shop.findById(req.params.id);

  if (!shop) {
    return res.status(404).json({
      message: "Shop not found."
    });
  }

  shop.isActive = false;

  await shop.save();

  res.json({
    message: "Shop archived. Historical orders are preserved."
  });
});

// ==========================================
// ERROR HANDLING
// ==========================================

app.use((err, req, res, next) => {
  console.error(err);

  res.status(500).json({
    message: "Unexpected server error."
  });
});

// ==========================================
// SERVER START
// ==========================================

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Smart Canteen API running on ${PORT}`);

      console.log(
        process.env.NTFY_TOPIC
          ? "Phone notifications configured."
          : "WARNING: NTFY_TOPIC is missing from .env"
      );
    });
  })
  .catch(err => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });
