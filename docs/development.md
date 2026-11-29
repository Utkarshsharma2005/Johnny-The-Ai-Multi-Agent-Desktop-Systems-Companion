# Johnny Development Guide

## Prerequisites

- **Python**: 3.10+ (tested on Python 3.14)
- **Node.js**: v18+ (tested on v24.16.0)
- **npm**: 9+ (tested on 11.13.0)
- **Rust / Cargo**: 1.80+ (for Tauri 2 desktop native compilation)
- **System Dev Headers** (Ubuntu): `build-essential`, `libgtk-3-dev`, `libwebkit2gtk-4.1-dev`, `pkg-config`, `libssl-dev`

---

## 1. Running Automated Tests

All backend tests can be run using the preconfigured virtual environment:

```bash
# Run all tests in deterministic offline/mock mode:
MODEL_PROVIDER=mock backend/venv/bin/python -m pytest tests/ -v
```

All 45 unit & integration tests pass with 0 failures.

---

## 2. Running the Backend Server

Start the FastAPI brain server:

```bash
cd backend
source venv/bin/activate
uvicorn main:app --reload --port 8000
```

The API will be available at:
- **API Base**: `http://localhost:8000`
- **Swagger Documentation**: `http://localhost:8000/docs`
- **Health Check**: `http://localhost:8000/health`

---

## 3. Running the Desktop Frontend

### Mode A: Web Dev Mode (Fast Iteration in Browser)
For immediate UI testing with hot module reloading:

```bash
cd apps/desktop
export PATH="/home/anshu-04/.nvm/versions/node/v24.16.0/bin:$PATH"
npm run dev
```
Open `http://localhost:1420` in your browser. You can click and drag the pet, watch it wander autonomously, trigger the radial Skill Wheel, and interact with the 11-tab console.

### Mode B: Native Linux Desktop Mode (Tauri 2 Floating Pet)
To run Johnny as a native frameless, floating Linux desktop companion:

```bash
cd apps/desktop
export PATH="/home/anshu-04/.nvm/versions/node/v24.16.0/bin:$PATH"
npm run tauri dev
```

---

## 4. Production Build Verification

Verify that all TypeScript code and Rust native wrappers compile cleanly:

```bash
# Frontend build
cd apps/desktop
npm run build

# Native Tauri build (from apps/desktop)
cd src-tauri
cargo build
```
