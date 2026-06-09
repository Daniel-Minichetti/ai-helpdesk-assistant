"""Convenience startup script — runs the FastAPI app with uvicorn."""
import os
import sys

if not os.path.exists(".env"):
    print("Warning: .env file not found. Copy .env.example to .env and add your ANTHROPIC_API_KEY.")

import uvicorn

if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
