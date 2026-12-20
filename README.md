# Smart Canteen – ITM Gwalior

A fresh MERN starter for a college canteen **pickup-only** ordering system.

## Included
- React + Vite responsive UI using the navy/orange reference theme
- Express REST API with JWT authentication and bcrypt password hashing
- MongoDB/Mongoose models for users, shops, menu items, orders, notifications
- Student registration with unique college roll number/login, shop browsing, 20+ menu items per shop, menu filtering, single-shop cart, checkout, pickup token, order history/tracking
- Staff endpoints and dashboard for assigned-shop order/menu management
- Admin endpoints and dashboard for users, shops, and orders
- Seed script for five active shops (Nescafe, Rajwadi, Beverage, Happiness, and Momos Adda) and 20 menu items per shop

## Requirements
- Node.js 20+ (LTS recommended)
- MongoDB Atlas account or local MongoDB
- Git (optional)

## 1. Configure the backend
Open a terminal in `backend`:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and set a real MongoDB connection string and a long random JWT secret.

```env
PORT=5000
MONGO_URI=mongodb+srv://YOUR_USER:YOUR_PASSWORD@YOUR_CLUSTER/smartcanteen?retryWrites=true&w=majority
JWT_SECRET=replace-with-a-long-random-secret
CLIENT_URL=http://localhost:5173
```

Install and seed:

```powershell
npm install
npm run seed
npm run dev
```

Backend health check: http://localhost:5000/api/health

The seed script keeps Nescafe, Rajwadi and Beverage, archives old Fastfood shop records without deleting historical orders, and activates Happiness and Momos Adda. It ensures each active shop has at least 20 menu choices without duplicating existing items, and refreshes menu image URLs by item name when re-run. The burger variants and shake flavours have separate image mappings instead of sharing one category image. Re-run `npm run seed` after updating the project; it does not delete existing orders or create a public admin account.

## 2. Create the first admin
Register a normal account through the website. Then, while the backend is stopped, use MongoDB Compass or Atlas Data Explorer to change that user's `role` field from `student` to `admin`.

For staff, set `role` to `staff` and set `shopId` to the ObjectId of the shop they manage. Never expose admin/staff registration publicly.

## 3. Run the frontend
Open another terminal in `frontend`:

```powershell
Copy-Item .env.example .env
npm install
npm run dev
```

Open http://localhost:5173

## Demo workflow
1. Register a student with a unique college roll number.
2. Browse a shop and add items to the cart.
3. Place an order using Cash at Pickup.
4. Sign in as staff (after assigning a staff account to a shop) and update order status.
5. Sign back in as the student and view the updated pickup status.

## Deployment
- MongoDB Atlas: create a database user, allow the deployment service to connect, and copy the connection URI.
- Render: create a Web Service from the `backend` folder. Build command `npm install`; start command `npm start`. Set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, and `NODE_ENV=production`.
- Vercel: import the repository and set Root Directory to `frontend`. Build command `npm run build`; output directory `dist`. Set `VITE_API_URL` to the deployed backend URL plus `/api`.
- Update backend `CLIENT_URL` to the deployed Vercel URL and redeploy.
- If using Render's free instance, it may sleep while inactive. Confirm current provider limits/pricing.

## Important security notes
- Change the JWT secret before deployment.
- Keep `.env` files out of Git.
- Do not use sample/demo passwords in production.
- Admin and staff roles must be assigned manually by a trusted administrator.
- Online payment is intentionally not faked; the starter supports Cash at Pickup only.
- Order status transitions and shop ownership are enforced by the backend, but production deployment should add rate limiting, email verification, password reset, image upload storage, audit logs, and automated tests.

## Project layout
```
smart-canteen/
  frontend/
  backend/
```
