from dotenv import load_dotenv
load_dotenv()

import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routes.campaign import router as campaign_router
from routes.export import router as export_router

logging.basicConfig(level=logging.INFO)

app = FastAPI(
    title="CampaignPilot AI",
    description="Multi-agent autonomous content factory for marketing teams.",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(campaign_router, prefix="/api")
app.include_router(export_router, prefix="/api")

@app.get("/")
def root():
    return {"status": "ok", "message": "CampaignPilot AI is running"}