"""LinkUp FastAPI backend."""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field

from ml.model_registry import get_registry
from ml.player_photos import load_cache_records


@asynccontextmanager
async def lifespan(app: FastAPI):
    registry = get_registry()
    app.state.registry = registry
    yield


app = FastAPI(
    title="LinkUp API",
    description="ML-powered soccer chemistry for players, trios, and teams.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class DuoRequest(BaseModel):
    playerA: str
    playerB: str


class TrioRequest(BaseModel):
    players: list[str] = Field(..., min_length=3, max_length=3)
    unitType: str = "midfield"


class TeamRequest(BaseModel):
    formation: str = "4-3-3"
    players: dict[str, str]


class RecommendRequest(BaseModel):
    contextType: str = "trio"
    players: list[str]
    unitType: str = "midfield"
    formation: str = "4-3-3"


class BackFourRequest(BaseModel):
    players: dict[str, str]


class FrontThreeRequest(BaseModel):
    players: dict[str, str]


class CoachFitRequest(BaseModel):
    coachId: str
    formation: str = "4-3-3"
    players: dict[str, str]


@app.get("/")
def root():
    """API root: there is no HTML app here — use the Next.js dev server on port 3000."""
    return RedirectResponse(url="/docs")


@app.get("/health")
def health():
    reg = get_registry()
    cache_records, cache_season = load_cache_records()
    return {
        "status": "ok",
        "players": len(reg.df),
        "usingMockData": reg.using_mock,
        "playerPhotoCacheCount": len(cache_records),
        "playerPhotoCacheSeason": cache_season,
    }


@app.get("/players")
def list_players():
    return get_registry().list_players()


@app.get("/players/map")
def pca_map():
    return get_registry().get_pca_map()


@app.get("/players/{player_id}")
def player_dna(player_id: str):
    try:
        return get_registry().get_player_dna(player_id)
    except KeyError:
        raise HTTPException(404, f"Player not found: {player_id}")


@app.get("/players/{player_id}/similar")
def similar_players(player_id: str, k: int = 8):
    try:
        return get_registry().get_similar(player_id, k=k)
    except KeyError:
        raise HTTPException(404, f"Player not found: {player_id}")


@app.post("/duo")
def duo_chemistry(req: DuoRequest):
    try:
        return get_registry().analyze_duo(req.playerA, req.playerB)
    except KeyError as e:
        raise HTTPException(404, str(e))


@app.post("/trio")
def trio_analysis(req: TrioRequest):
    try:
        return get_registry().analyze_trio(req.players, req.unitType)
    except KeyError as e:
        raise HTTPException(404, str(e))


@app.post("/team")
def team_analysis(req: TeamRequest):
    try:
        return get_registry().analyze_team(req.formation, req.players)
    except KeyError as e:
        raise HTTPException(404, str(e))


@app.post("/recommend")
def recommend(req: RecommendRequest):
    try:
        return get_registry().recommend(
            req.contextType, req.players, req.unitType, req.formation
        )
    except KeyError as e:
        raise HTTPException(404, str(e))


@app.post("/unit/back-four")
def unit_back_four(req: BackFourRequest):
    try:
        return get_registry().analyze_back_four_unit(req.players)
    except KeyError as e:
        raise HTTPException(404, str(e))


@app.post("/unit/front-three")
def unit_front_three(req: FrontThreeRequest):
    try:
        return get_registry().analyze_front_three_unit(req.players)
    except KeyError as e:
        raise HTTPException(404, str(e))


@app.get("/coaches")
def list_coaches():
    return get_registry().get_coaches()


@app.post("/coach-fit")
def coach_fit(req: CoachFitRequest):
    try:
        return get_registry().analyze_coach_fit_team(req.coachId, req.formation, req.players)
    except KeyError as e:
        raise HTTPException(404, str(e))
    except ValueError as e:
        raise HTTPException(400, str(e))
