# Sonic — Free Music & Video Streaming

100% free Spotify-style web app with an Apple-inspired dark glassmorphism UI, live **Jam** rooms, playlists, liked songs & videos, Google Sign-In, and local/Google Drive uploads.

## Deploy for Free ($0/month)

1. **Database:** MongoDB Atlas M0 (Free)
2. **Backend (`server/`):** Deploy as a Web Service on **Render**
   - Root Directory: `server`
   - Build Command: `npm install`
   - Start Command: `npm start`
   - Env Vars: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (plus optional `GOOGLE_DRIVE_REFRESH_TOKEN` & `GOOGLE_DRIVE_FOLDER_ID` for 15 GB persistent Drive storage)
3. **Frontend (`client/`):** Deploy on **Vercel** or **Netlify**
   - Root Directory: `client`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Env Var: `VITE_API_URL=https://your-render-backend.onrender.com`

