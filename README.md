# Paykar.tj

Korzinka shop: one repo, four parts. Each part has one owner.

| Folder | What | Owner | Branch |
|---|---|---|---|
| [`backend/`](backend/) | API: NestJS + TypeORM + PostgreSQL + Swagger | @m1rzzoevv-ctrl | `main` |
| [`admin/`](admin/) | Admin panel (web) | Abdullo (@abdullomobile-dev) | `Admin-Abdullo` |
| [`web/`](web/) | Shop website | Rajabali (@RAJABALI924) | `Web-Rajabali` |
| [`mobile/`](mobile/) | Shop mobile app (Flutter) | Abubakr (@Abubakr-maker) | `Mobile-Abubakr` |

**Everyone building a client starts here:** [API_GUIDE.md](API_GUIDE.md): which calls each screen makes, answers, errors, Flutter and TypeScript examples. The full API description is [openapi.json](openapi.json); the live docs are at `<API address>/docs`.

## How we work

1. Work only in your own branch and your own folder.
2. Keep your branch up to date: `git pull origin main`.
3. When a piece is ready, open a **Pull Request** from your branch into `main`.
4. The owner of each folder you changed must approve it (see [`.github/CODEOWNERS`](.github/CODEOWNERS)). Then it can be merged.

Nobody pushes straight to `main`.

```bash
git clone https://github.com/m1rzzoevv-ctrl/Paykar.tj.git
cd Paykar.tj
git checkout Web-Rajabali     # your branch
# work in web/ only
git add web
git commit -m "Product list page"
git push
```
