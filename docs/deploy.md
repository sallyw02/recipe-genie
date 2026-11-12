# Deploying Recipe Genie

Recipe Genie runs on Vercel, with Supabase for the database and logins. Local development and the live app share one Supabase project, so anything you do locally changes live data.

## First deploy

Sign in to Vercel with GitHub, choose Add New Project, and import this repository. Vercel detects Next.js, so the build settings can stay as they are.

Before deploying, add these four environment variables with the values from your `.env.local`, for all environments.

```
DATABASE_URL
NEXT_PUBLIC_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ANTHROPIC_API_KEY
```

ANTHROPIC_API_KEY comes from an API key you create at platform.claude.com. Set a monthly spending limit there too. Without the key, "Fill in recipe" falls back to sorting copied text by headings and using a website's recipe data as it is.

DATABASE_URL must be the transaction pooler address on port 6543. After the deploy finishes, note the live address Vercel gives you.

In Supabase, open Authentication, then URL Configuration. Set Site URL to the live address. Add these two entries to Redirect URLs, using your live address in the first.

```
https://your-app.vercel.app/auth/callback
http://localhost:3000/auth/callback
```

The "Reset password" email template must link to this address.

```
{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery
```

To check the deploy, create two accounts on the live address, add a recipe to one, and confirm the other cannot see it.

## Later deploys

Vercel deploys every merge to main, and each pull request gets its own preview address. Previews use the same Supabase project, so data changed on a preview is live data.

Vercel does not run migrations. When a change adds a file to `db/migrations`, run `npm run migrate` locally before merging, and make sure the migration still works with the code that is currently live.

## Known limits

No email service is connected, so password reset emails only reach Supabase project team members, at about 2 emails an hour. Anyone else who forgets their password is locked out until an email service is added.

Vercel's free Hobby plan is for non-commercial use only.
