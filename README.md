# Market Prediction Dashboard

Static dashboard for the Codex market automations. It reads the published Google Sheets CSV feed and can be hosted for free on Vercel, Netlify, or Cloudflare Pages.

## Files

- `index.html` is the dashboard shell.
- `styles.css` contains the responsive interface.
- `app.js` reads and renders the Google Sheets CSV feed.
- `vercel.json` keeps the free Vercel deployment simple.

## Free Vercel Deployment

1. Create a GitHub repository.
2. Upload these files to the repository root.
3. Open Vercel and choose Add New Project.
4. Import the repository.
5. Keep the framework preset as Other or Static.
6. Deploy.

Vercel will provide a free URL like `https://your-project-name.vercel.app`.
