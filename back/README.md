# back

A modern API backend built with **Hono + TypeScript + Prettier + ESLint** for **CloudFlare Workers**.

## 🚀 Features

- **[Hono](https://hono.dev/)** - Ultra-fast web framework for the Edge
- **TypeScript** - Type-safe development 
- **CloudFlare Workers** - Edge deployment platform
- **Prettier** - Code formatting
- **ESLint** - Code linting and best practices
- **CORS & Logging** - Built-in middleware support

## 🛠️ Technology Stack

- **Runtime**: Node.js v18+
- **Framework**: Hono v4
- **Language**: TypeScript v5
- **Deployment**: CloudFlare Workers
- **Package Manager**: npm
- **Code Quality**: ESLint v9 + Prettier v3

## 📋 Prerequisites

- Node.js >= 18.0.0
- npm >= 9.0.0
- CloudFlare Workers account (for deployment)

## 🏗️ Installation

```bash
# Clone the repository
git clone <repository-url>
cd back

# Install dependencies
npm install
```

## 🚀 Development

```bash
# Start development server
npm run dev

# The API will be available at http://localhost:8787
```

## 📝 Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build TypeScript to JavaScript |
| `npm run deploy` | Deploy to CloudFlare Workers |
| `npm run lint` | Run ESLint |
| `npm run lint:fix` | Fix ESLint issues automatically |
| `npm run format` | Format code with Prettier |
| `npm run format:check` | Check code formatting |
| `npm run type-check` | Run TypeScript type checking |
| `npm run check` | Run all checks (type-check + lint + format) |
| `npm run fix` | Fix all issues (lint + format) |

## 📚 API Endpoints

### Base URL: `http://localhost:8787` (development)

| Method | Endpoint | Description | Response |
|--------|----------|-------------|----------|
| GET | `/` | Welcome message | `{"message": "Welcome to Hono API...", "timestamp": "...", "status": "healthy"}` |
| GET | `/api/health` | Health check | `{"status": "ok", "timestamp": "...", "uptime": ...}` |
| GET | `/api/hello/:name` | Greeting with name | `{"message": "Hello, {name}!", "timestamp": "..."}` |

### Example Requests

```bash
# Welcome endpoint
curl http://localhost:8787/

# Health check
curl http://localhost:8787/api/health

# Greeting
curl http://localhost:8787/api/hello/World
```

## 🚀 Deployment

### Deploy to CloudFlare Workers

1. **Login to CloudFlare**:
   ```bash
   npx wrangler login
   ```

2. **Deploy**:
   ```bash
   npm run deploy
   ```

3. **Configure your domain** (optional):
   - Update `wrangler.toml` with your custom domain
   - Set up routes in CloudFlare dashboard

## 📁 Project Structure

```
back/
├── src/
│   └── index.ts          # Main Hono application
├── dist/                 # Build output (auto-generated)
├── node_modules/         # Dependencies
├── .gitignore           # Git ignore rules
├── .prettierrc.json     # Prettier configuration
├── .prettierignore      # Prettier ignore rules
├── eslint.config.js     # ESLint configuration
├── tsconfig.json        # TypeScript configuration
├── wrangler.toml        # CloudFlare Workers configuration
├── package.json         # Project dependencies and scripts
└── README.md           # This file
```

## ⚙️ Configuration

### TypeScript (`tsconfig.json`)
- Target: ES2022
- Module: ESNext with bundler resolution
- CloudFlare Workers types included
- Strict mode enabled

### ESLint (`eslint.config.js`)
- ESLint v9 flat config format
- TypeScript support
- Prettier integration
- Node.js globals support

### Prettier (`.prettierrc.json`)
- Semi-colons: enabled
- Single quotes: enabled
- Print width: 80 characters
- Tab width: 2 spaces

### CloudFlare Workers (`wrangler.toml`)
- Entry point: `src/index.ts`
- Compatibility date: 2024-12-01
- Ready for KV, R2, and other bindings

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Run quality checks: `npm run check`
5. Fix any issues: `npm run fix`
6. Commit your changes (`git commit -m 'Add amazing feature'`)
7. Push to the branch (`git push origin feature/amazing-feature`)
8. Open a Pull Request

## 📄 License

This project is licensed under the ISC License.

## 👥 Author

**Tsukuba Bus Development (Temporary)**

