from fastapi import FastAPI
from fastapi.testclient import TestClient

from ultron.server.notemetq_licensing import router


def test_free_and_premium_membership_and_card(monkeypatch, tmp_path):
    monkeypatch.setenv("NOTEMETQ_DB_PATH", str(tmp_path / "members.sqlite3"))
    monkeypatch.setenv("NOTEMETQ_PREMIUM_ACTIVATION_CODE", "test-secret-activation-code")
    app = FastAPI()
    app.include_router(router)
    with TestClient(app) as client:
        created = client.post("/v1/notemetq/register", json={"name": "Yatharth", "age": 18})
        assert created.status_code == 200
        token = created.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        free = client.post("/v1/notemetq/membership/select", json={"plan": "free"}, headers=headers)
        assert free.status_code == 200
        assert free.json()["next"] == "zip"

        blocked = client.post(
            "/v1/notemetq/cards", json={"display_name": "Yatharth", "age": 18}, headers=headers
        )
        assert blocked.status_code == 403

        activated = client.post(
            "/v1/notemetq/membership/activate",
            json={"activation_code": "test-secret-activation-code"},
            headers=headers,
        )
        assert activated.status_code == 200
        assert activated.json()["plan"] == "premium"

        card = client.post(
            "/v1/notemetq/cards",
            json={"display_name": "Yatharth Shrivastava", "age": 18, "work": "Developer"},
            headers=headers,
        )
        assert card.status_code == 200
        identity = client.get(card.json()["identity_api_url"])
        assert identity.status_code == 200
        assert identity.json()["display_name"] == "Yatharth Shrivastava"
        public_card = client.get(card.json()["identity_url"])
        assert public_card.status_code == 200
        assert "Yatharth Shrivastava" in public_card.text
        assert "NOTQSHO / NOTEMETQ" in public_card.text


def test_activation_fails_when_code_is_wrong(monkeypatch, tmp_path):
    monkeypatch.setenv("NOTEMETQ_DB_PATH", str(tmp_path / "members.sqlite3"))
    monkeypatch.setenv("NOTEMETQ_PREMIUM_ACTIVATION_CODE", "right-code")
    app = FastAPI()
    app.include_router(router)
    with TestClient(app) as client:
        created = client.post("/v1/notemetq/register", json={"name": "Yatharth", "age": 18})
        headers = {"Authorization": f"Bearer {created.json()['access_token']}"}
        denied = client.post(
            "/v1/notemetq/membership/activate",
            json={"activation_code": "wrong-code"},
            headers=headers,
        )
        assert denied.status_code == 403


def test_authority_card_accepts_uploaded_image_data_urls(monkeypatch, tmp_path):
    monkeypatch.setenv("NOTEMETQ_DB_PATH", str(tmp_path / "members.sqlite3"))
    monkeypatch.setenv("NOTEMETQ_PREMIUM_ACTIVATION_CODE", "test-secret-activation-code")
    app = FastAPI()
    app.include_router(router)
    with TestClient(app) as client:
        created = client.post("/v1/notemetq/register", json={"name": "Yatharth", "age": 18})
        headers = {"Authorization": f"Bearer {created.json()['access_token']}"}
        client.post("/v1/notemetq/membership/activate", json={"activation_code": "test-secret-activation-code"}, headers=headers)
        card = client.post(
            "/v1/notemetq/cards",
            headers=headers,
            json={
                "display_name": "Yatharth",
                "age": 18,
                "photo_url": "data:image/png;base64,aGVsbG8=",
                "signature_url": "data:image/webp;base64,aGVsbG8=",
                "background": "Independent software developer",
            },
        )
        assert card.status_code == 200
        view = client.get(card.json()["identity_url"])
        assert view.status_code == 200
        assert "data:image/png;base64" in view.text
        assert "data:image/webp;base64" in view.text
        assert "Independent software developer" in view.text
