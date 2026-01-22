from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pythainlp.transliterate import romanize

app = FastAPI()

# Allow your JavaScript to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, replace with your specific domain
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/romanize")
def get_romanized(text: str):
    # engine="royin" follows the Royal Thai General System of Transcription
    english_name = romanize(text, engine="royin")
    return {"english": english_name.upper()}

if __name__ == "__main__":
    import uvicorn
    # Runs the server on http://127.0.0.1:8000
    uvicorn.run(app, host="127.0.0.1", port=8000)