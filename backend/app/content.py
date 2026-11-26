from pydantic import BaseModel, Field, ConfigDict, model_validator
from typing import Literal

PIRATES = {
    "captain": "Legendary Captain",
    "queen": "Pirate Queen",
    "hunter": "Treasure Hunter",
    "navigator": "Royal Navigator",
    "shadow": "Shadow Sailor",
}
OBJECTS = {
    "stone": (
        "Sounding lead",
        "A salt-stained lead weight. Its hollow base still holds grains from the seabed.",
    ),
    "cup": (
        "Rain cup",
        "A battered copper measure marked with the heights of past storms.",
    ),
    "lens": ("Burning glass", "A thick convex lens in a blackened brass frame."),
    "pipe": (
        "Bosun’s whistle",
        "A silver pipe with a hollow chamber and a narrow mouthpiece.",
    ),
    "disc": (
        "Star dial",
        "A wheel of engraved constellations with a movable brass pointer.",
    ),
    "bottle": (
        "Corked message bottle",
        "Green glass surrounds a rolled slip of paper. Wax seals the cork.",
    ),
    "watch": (
        "Stopped pocket watch",
        "Two fine hands rest over a dial engraved with the hours of the watch.",
    ),
    "key": (
        "Bent cabin key",
        "Salt has darkened the iron bow. Two square teeth rise from its twisted stem.",
    ),
    "spyglass": (
        "Cracked spyglass",
        "A hairline crack crosses the lens of this leather-bound brass telescope.",
    ),
    "coin": (
        "Pirate lucky coin",
        "A worn silver coin with a skull on one side and a blank reverse.",
    ),
}
CHESTS = {
    "earth": "Earth",
    "water": "Water",
    "fire": "Fire",
    "air": "Air",
    "sky": "Sky",
}
CHEST_OBJECTS = frozenset(("stone", "cup", "lens", "pipe", "disc"))


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Riddle(Strict):
    prompt: str = Field(min_length=5, max_length=1200)
    answer: str = Field(max_length=32)
    hint: str = Field(min_length=1, max_length=300)


class Puzzle(Riddle):
    digit: str = Field(pattern=r"^[0-9]$")


class Rules(Strict):
    chest: int = Field(ge=0, le=10000)
    coordinates: int = Field(ge=0, le=10000)
    challenge: int = Field(ge=0, le=10000)
    vault: int = Field(ge=0, le=10000)
    mistake: int = Field(ge=0, le=1000)
    hint: int = Field(ge=0, le=1000)
    limit_minutes: int = Field(ge=0, le=1440)
    bonus_per_minute: int = Field(ge=0, le=1000)
    tiebreak: Literal["time", "mistakes"]


class Content(Strict):
    riddles: dict[str, Riddle]
    tracking: Riddle
    challenges: dict[str, Puzzle]
    rules: Rules

    @model_validator(mode="after")
    def valid(self):
        import re

        answers = {r.answer for r in self.riddles.values()}
        if (
            set(self.riddles) != set(CHESTS)
            or answers != CHEST_OBJECTS
        ):
            raise ValueError("Assign each of stone, cup, lens, pipe and disc to one chest.")
        if set(self.challenges) != set("1234") or not re.fullmatch(
            r"-?\d+,-?\d+", self.tracking.answer
        ):
            raise ValueError("Use four numbered challenges and an X,Y answer.")
        if any(not p.answer for p in self.challenges.values()):
            raise ValueError("Every challenge needs an answer.")
        return self


DEFAULT = Content.model_validate(
    {
        "riddles": {
            k: dict(prompt=p, answer=a, hint=h)
            for k, p, a, h in [
                (
                    "earth",
                    "I leave the deck with no feet, kiss land no eye can see, and bring a little of it home. What am I?",
                    "stone",
                    "Look for the tool sailors lower to measure depth.",
                ),
                (
                    "water",
                    "Clouds fill my belly, yet I never drink. My rings remember how much the sky has wept.",
                    "cup",
                    "Find a marked vessel for collecting fresh water.",
                ),
                (
                    "fire",
                    "I carry no ember and burn no oil. Give me a clear noon and I can wake a sleeping flame.",
                    "lens",
                    "A curved piece of glass can gather sunlight.",
                ),
                (
                    "air",
                    "The crew obeys my voice, though I have no tongue. Without a borrowed breath, I command no one.",
                    "pipe",
                    "The boatswain signals the crew with a small instrument.",
                ),
                (
                    "sky",
                    "My painted night turns in a sailor’s palm. When the pole star stands still, I tell the hour.",
                    "disc",
                    "Look for a round instrument marked with stars.",
                ),
            ]
        },
        "tracking": dict(
            prompt="X · Continue the triangular sequence 1, 3, 6, 10, __. Add the decimal value of binary 1011 to that next number.\nY · The plate reads WZHQWB. Each letter was shifted forward three places. Reverse the shift and enter the decoded number.",
            answer="26,20",
            hint="The sequence adds 2, 3, 4, then 5. Move each cipher letter back three letters.",
        ),
        "challenges": {
            k: dict(prompt=p, answer=a, digit=d, hint=h)
            for k, p, a, d, h in [
                (
                    "1",
                    "Output prediction · Python\ncoins = [2, 5, 8]\nprint(coins[-1] - coins[0])\nWhat is printed?",
                    "6",
                    "6",
                    "A negative index starts at the end.",
                ),
                (
                    "2",
                    "Debugging · Python\n# The chest must open when both keys are present.\nopen_chest = brass or silver\nWhich single Python operator should replace or?",
                    "and",
                    "3",
                    "Both conditions must be true.",
                ),
                (
                    "3",
                    "Loops and conditions · Python\ntotal = 0\nfor n in range(1, 6):\n    if n % 2 == 0:\n        total += n // 2\nWhat is the final total?",
                    "3",
                    "8",
                    "Only 2 and 4 reach the addition.",
                ),
                (
                    "4",
                    "Functions · Python\ndef tide(n):\n    if n < 2: return 1\n    return n + tide(n - 2)\nWhat does tide(4) return?",
                    "7",
                    "7",
                    "Expand tide(4), then tide(2), then tide(0).",
                ),
            ]
        },
        "rules": dict(
            chest=100,
            coordinates=200,
            challenge=75,
            vault=250,
            mistake=0,
            hint=10,
            limit_minutes=0,
            bonus_per_minute=0,
            tiebreak="time",
        ),
    }
)
