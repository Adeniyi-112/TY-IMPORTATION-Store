# TY IMPORTATION STORE

A multi-page online store for TY IMPORTATION. Customers can create accounts, browse goods, select varieties and quantities, then prepare an order on WhatsApp. Approved admins manage products from a separate dashboard.

## Pages
- `index.html` – home
- `shop.html` – product catalogue
- `cart.html` – cart and varieties
- `login.html` – customer sign in / registration
- `checkout.html` – order review and WhatsApp handoff
- `admin.html` – private product management

## Setup
1. Create a Supabase project.
2. In Supabase SQL Editor, run all of `supabase-setup.sql`.
3. Put the Supabase Project URL and anon/public key in `config.js`. Never use the service_role key in browser code.
4. Set the store WhatsApp number in `config.js` in international format, digits only (Nigeria example starts with 234).
5. Deploy this repository to Vercel.
6. Open the website and create your own account. In Supabase Dashboard > Authentication > Users, copy your user's UUID. Run the final admin insert statement in the SQL editor with that UUID. This grants admin access to that account only.

## Important
The admin dashboard is protected by Supabase Auth and Row Level Security. Do not make an account admin by editing browser code. Do not publish secrets. Product photos are stored in the public `product-images` bucket; only approved admins can upload or delete them.

This repository is a front-end starter until Supabase credentials, WhatsApp number and admin membership are configured.