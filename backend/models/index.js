
const mongoose = require("mongoose");

// ===============================
// USER MODEL
// ===============================
const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80
  },
  phone: {
    type: String,
    required: true,
    trim: true
  },
  rollNumber: {
    type: String,
    trim: true,
    uppercase: true,
    unique: true,
    sparse: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    select: false
  },
  role: {
    type: String,
    enum: ["student", "staff", "admin"],
    default: "student"
  },
  shopId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Shop",
    default: null
  }
}, { timestamps: true });


// ===============================
// SHOP MODEL
// ===============================
const shopSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true
  },
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  slug: {
    type: String,
    required: true,
    unique: true
  },
  description: String,
  image: String,
  openingHours: {
    type: String,
    default: "8:00 AM – 6:00 PM"
  },
  isOpen: {
    type: Boolean,
    default: true
  },
  tokenPrefix: {
    type: String,
    required: true
  }
}, { timestamps: true });


// ===============================
// MENU ITEM MODEL
// ===============================
const menuItemSchema = new mongoose.Schema({
  shopId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Shop",
    required: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: String,
  category: {
    type: String,
    default: "Snacks"
  },
  price: {
    type: Number,
    required: true,
    min: 1
  },
  image: String,
  isVeg: {
    type: Boolean,
    default: true
  },
  isAvailable: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });


// ===============================
// ORDER MODEL
// ===============================
const orderSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  shopId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Shop",
    required: true
  },
  items: [{
    menuItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "MenuItem"
    },
    name: String,
    price: Number,
    quantity: Number,
    image: String
  }],
  subtotal: {
    type: Number,
    required: true
  },
  discount: {
    type: Number,
    default: 0
  },
  total: {
    type: Number,
    required: true
  },
  paymentMethod: {
    type: String,
    enum: ["cash_at_pickup"],
    default: "cash_at_pickup"
  },
  status: {
    type: String,
    enum: [
      "Pending",
      "Accepted",
      "Preparing",
      "Ready for Pickup",
      "Completed",
      "Cancelled"
    ],
    default: "Pending"
  },
  token: {
    type: String,
    required: true,
    unique: true
  },
  statusTimes: {
    type: Map,
    of: Date,
    default: {}
  },
  rejectionReason: String
}, { timestamps: true });


// ===============================
// NOTIFICATION MODEL
// ===============================
const notificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
    index: true
  },
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Order"
  },
  message: {
    type: String,
    required: true
  },
  isRead: {
    type: Boolean,
    default: false
  }
}, { timestamps: true });


// ===============================
// ORDER MESSAGE MODEL
// ===============================
const messageSchema = new mongoose.Schema({
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Order",
    required: true,
    index: true
  },

  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  receiverId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
  },

  message: {
    type: String,
    required: true,
    trim: true,
    maxlength: 1000
  },

  messageType: {
    type: String,
    enum: [
      "text",
      "order_ready",
      "order_cancelled",
      "status_event"
    ],
    default: "text"
  },

  isRead: {
    type: Boolean,
    default: false
  }

}, { timestamps: true });


// Message indexes
messageSchema.index({ orderId: 1, createdAt: 1 });
messageSchema.index({ receiverId: 1, isRead: 1 });


// ===============================
// EXPORT ALL MODELS
// ===============================
module.exports = {
  User: mongoose.model("User", userSchema),
  Shop: mongoose.model("Shop", shopSchema),
  MenuItem: mongoose.model("MenuItem", menuItemSchema),
  Order: mongoose.model("Order", orderSchema),
  Notification: mongoose.model("Notification", notificationSchema),
  Message: mongoose.model("Message", messageSchema)
};
