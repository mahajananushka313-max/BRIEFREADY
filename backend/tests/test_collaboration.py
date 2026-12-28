from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app


def _register_and_set_role(client: TestClient, role: str) -> tuple[str, str]:
    email = f"{role}_{uuid4().hex[:8]}@example.com"
    res = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": f"Test {role.title()}"},
    )
    assert res.status_code == 201
    token = res.json()["access_token"]
    r2 = client.post(
        "/api/v1/auth/select-role",
        headers={"Authorization": f"Bearer {token}"},
        json={"account_role": role},
    )
    assert r2.status_code == 200
    return token, email


def test_collaboration_invitation_lifecycle():
    with TestClient(app) as client:
        client_token, client_email = _register_and_set_role(client, "client")
        freelancer_token, freelancer_email = _register_and_set_role(client, "freelancer")
        other_freelancer_token, _ = _register_and_set_role(client, "freelancer")

        # Client creates project
        proj_res = client.post(
            "/api/v1/projects",
            headers={"Authorization": f"Bearer {client_token}"},
            json={"name": "Collab Project"},
        )
        assert proj_res.status_code == 201
        project_id = proj_res.json()["id"]

        # Client cannot invite self
        self_inv = client.post(
            f"/api/v1/projects/{project_id}/invitations",
            headers={"Authorization": f"Bearer {client_token}"},
            json={"email": client_email},
        )
        assert self_inv.status_code == 400

        # Client invites freelancer
        inv_res = client.post(
            f"/api/v1/projects/{project_id}/invitations",
            headers={"Authorization": f"Bearer {client_token}"},
            json={"email": freelancer_email},
        )
        assert inv_res.status_code == 201
        inv_id = inv_res.json()["id"]
        assert inv_res.json()["status"] == "pending"

        # Duplicate invitation rejected
        dup_res = client.post(
            f"/api/v1/projects/{project_id}/invitations",
            headers={"Authorization": f"Bearer {client_token}"},
            json={"email": freelancer_email},
        )
        assert dup_res.status_code == 409

        # Other freelancer cannot accept
        bad_accept = client.post(
            f"/api/v1/collaboration/invitations/{inv_id}/accept",
            headers={"Authorization": f"Bearer {other_freelancer_token}"},
        )
        assert bad_accept.status_code == 404

        # Intended freelancer lists and accepts
        my_invs = client.get(
            "/api/v1/collaboration/invitations",
            headers={"Authorization": f"Bearer {freelancer_token}"},
        )
        assert my_invs.status_code == 200
        assert len(my_invs.json()) == 1

        acc_res = client.post(
            f"/api/v1/collaboration/invitations/{inv_id}/accept",
            headers={"Authorization": f"Bearer {freelancer_token}"},
        )
        assert acc_res.status_code == 200
        assert acc_res.json()["status"] == "accepted"

        # Accepted freelancer can access shared project and list it
        get_shared = client.get(
            f"/api/v1/projects/{project_id}",
            headers={"Authorization": f"Bearer {freelancer_token}"},
        )
        assert get_shared.status_code == 200
        assert get_shared.json()["id"] == project_id

        # Accepted freelancer cannot delete or update owner-only project settings
        del_attempt = client.delete(
            f"/api/v1/projects/{project_id}",
            headers={"Authorization": f"Bearer {freelancer_token}"},
        )
        assert del_attempt.status_code == 403

        # Unassigned freelancer cannot access shared project
        unassigned_get = client.get(
            f"/api/v1/projects/{project_id}",
            headers={"Authorization": f"Bearer {other_freelancer_token}"},
        )
        assert unassigned_get.status_code == 404


def test_revoked_invitation_cannot_be_accepted():
    with TestClient(app) as client:
        client_token, _ = _register_and_set_role(client, "client")
        freelancer_token, freelancer_email = _register_and_set_role(client, "freelancer")

        proj_res = client.post(
            "/api/v1/projects",
            headers={"Authorization": f"Bearer {client_token}"},
            json={"name": "Revoke Test"},
        )
        project_id = proj_res.json()["id"]

        inv_id = client.post(
            f"/api/v1/projects/{project_id}/invitations",
            headers={"Authorization": f"Bearer {client_token}"},
            json={"email": freelancer_email},
        ).json()["id"]

        rev = client.post(
            f"/api/v1/projects/{project_id}/invitations/{inv_id}/revoke",
            headers={"Authorization": f"Bearer {client_token}"},
        )
        assert rev.status_code == 200
        assert rev.json()["status"] == "revoked"

        acc = client.post(
            f"/api/v1/collaboration/invitations/{inv_id}/accept",
            headers={"Authorization": f"Bearer {freelancer_token}"},
        )
        assert acc.status_code == 409


def test_freelancer_creates_project_and_invites_client():
    with TestClient(app) as client:
        freelancer_token, _ = _register_and_set_role(client, "freelancer")
        other_freelancer_token, other_freelancer_email = _register_and_set_role(client, "freelancer")
        client_token, client_email = _register_and_set_role(client, "client")

        proj_res = client.post(
            "/api/v1/projects",
            headers={"Authorization": f"Bearer {freelancer_token}"},
            json={"name": "Freelancer Scoped Project"},
        )
        assert proj_res.status_code == 201
        project_id = proj_res.json()["id"]

        # Freelancer cannot invite another freelancer
        bad_inv = client.post(
            f"/api/v1/projects/{project_id}/invitations",
            headers={"Authorization": f"Bearer {freelancer_token}"},
            json={"email": other_freelancer_email},
        )
        assert bad_inv.status_code == 404

        # Freelancer invites client
        inv_res = client.post(
            f"/api/v1/projects/{project_id}/invitations",
            headers={"Authorization": f"Bearer {freelancer_token}"},
            json={"email": client_email},
        )
        assert inv_res.status_code == 201
        inv_id = inv_res.json()["id"]
        assert inv_res.json()["role"] == "client"

        # Client accepts and can view project, but cannot delete it
        acc = client.post(
            f"/api/v1/collaboration/invitations/{inv_id}/accept",
            headers={"Authorization": f"Bearer {client_token}"},
        )
        assert acc.status_code == 200
        assert acc.json()["status"] == "accepted"

        get_proj = client.get(
            f"/api/v1/projects/{project_id}",
            headers={"Authorization": f"Bearer {client_token}"},
        )
        assert get_proj.status_code == 200

        del_proj = client.delete(
            f"/api/v1/projects/{project_id}",
            headers={"Authorization": f"Bearer {client_token}"},
        )
        assert del_proj.status_code == 403

        # Other freelancer still has no access
        assert (
            client.get(
                f"/api/v1/projects/{project_id}",
                headers={"Authorization": f"Bearer {other_freelancer_token}"},
            ).status_code
            == 404
        )

        # Freelancer owner cannot confirm client requirement (403)
        req_res = client.post(
            "/api/v1/requirements",
            headers={"Authorization": f"Bearer {freelancer_token}"},
            json={
                "project_id": project_id,
                "title": "Auth flow",
                "description": "Support email login",
                "category": "functional",
                "status": "needs_clarification",
            },
        )
        assert req_res.status_code == 201
        req_id = req_res.json()["id"]

        f_confirm = client.patch(
            f"/api/v1/requirements/{req_id}",
            headers={"Authorization": f"Bearer {freelancer_token}"},
            json={"status": "confirmed"},
        )
        assert f_confirm.status_code == 403

        # Client collaborator on freelancer-owned project CAN confirm requirement (200)
        c_confirm = client.patch(
            f"/api/v1/requirements/{req_id}",
            headers={"Authorization": f"Bearer {client_token}"},
            json={"status": "confirmed"},
        )
        assert c_confirm.status_code == 200
        assert c_confirm.json()["status"] == "confirmed"

        # Deliverable approval: freelancer cannot approve (403), client collaborator can (200)
        deliv_res = client.post(
            "/api/v1/deliverables",
            headers={"Authorization": f"Bearer {freelancer_token}"},
            json={"project_id": project_id, "title": "API Spec", "status": "planned"},
        )
        assert deliv_res.status_code == 201
        deliv_id = deliv_res.json()["id"]

        f_approve = client.patch(
            f"/api/v1/deliverables/{deliv_id}",
            headers={"Authorization": f"Bearer {freelancer_token}"},
            json={"status": "completed"},
        )
        assert f_approve.status_code == 403

        c_approve = client.patch(
            f"/api/v1/deliverables/{deliv_id}",
            headers={"Authorization": f"Bearer {client_token}"},
            json={"status": "completed"},
        )
        assert c_approve.status_code == 200
        assert c_approve.json()["status"] == "completed"


def test_unregistered_email_invitation_resend_and_wrong_email(monkeypatch):
    captured_tokens: list[str] = []

    def _fake_send(**kwargs):
        captured_tokens.append(kwargs["raw_token"])
        return True

    monkeypatch.setattr("app.api.routes.collaboration.send_project_invitation_email", _fake_send)

    with TestClient(app) as client:
        client_token, _ = _register_and_set_role(client, "client")
        wrong_token, _ = _register_and_set_role(client, "freelancer")

        proj_res = client.post(
            "/api/v1/projects",
            headers={"Authorization": f"Bearer {client_token}"},
            json={"name": "Email Invite Project"},
        )
        project_id = proj_res.json()["id"]

        invited_email = f"new_free_{uuid4().hex[:8]}@example.com"
        inv_res = client.post(
            f"/api/v1/projects/{project_id}/invitations",
            headers={"Authorization": f"Bearer {client_token}"},
            json={"email": invited_email},
        )
        assert inv_res.status_code == 201
        inv_id = inv_res.json()["id"]
        assert len(captured_tokens) == 1
        first_token = captured_tokens[0]

        # Preview works without auth
        prev = client.get(f"/api/v1/collaboration/invitations/preview?token={first_token}")
        assert prev.status_code == 200
        assert prev.json()["project_name"] == "Email Invite Project"

        # Resend rotates token
        resend = client.post(
            f"/api/v1/projects/{project_id}/invitations/{inv_id}/resend",
            headers={"Authorization": f"Bearer {client_token}"},
        )
        assert resend.status_code == 200
        assert len(captured_tokens) == 2
        second_token = captured_tokens[1]
        assert second_token != first_token

        # Old token no longer works
        assert (
            client.get(f"/api/v1/collaboration/invitations/preview?token={first_token}").status_code
            == 404
        )

        # Wrong email cannot accept
        wrong_acc = client.post(
            "/api/v1/collaboration/invitations/accept-by-token",
            headers={"Authorization": f"Bearer {wrong_token}"},
            json={"token": second_token},
        )
        assert wrong_acc.status_code == 403

        # Invited user registers, selects role, and accepts by token
        reg = client.post(
            "/api/v1/auth/register",
            json={"email": invited_email, "password": "Password123!", "full_name": "New Freelancer"},
        )
        assert reg.status_code == 201
        new_token = reg.json()["access_token"]

        acc = client.post(
            "/api/v1/collaboration/invitations/accept-by-token",
            headers={"Authorization": f"Bearer {new_token}"},
            json={"token": second_token},
        )
        assert acc.status_code == 200
        assert acc.json()["status"] == "accepted"

        # Replay fails (404)
        replay = client.post(
            "/api/v1/collaboration/invitations/accept-by-token",
            headers={"Authorization": f"Bearer {new_token}"},
            json={"token": second_token},
        )
        assert replay.status_code == 404


def test_sqlite_project_collaborators_migration_preserves_rows(tmp_path, monkeypatch):
    from sqlalchemy import create_engine, text
    from app.core import database

    db_path = tmp_path / "legacy_collab.db"
    temp_engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
    monkeypatch.setattr(database, "engine", temp_engine)
    monkeypatch.setattr(database, "_is_sqlite", True)

    with temp_engine.begin() as conn:
        conn.execute(text("CREATE TABLE users (id VARCHAR(36) PRIMARY KEY)"))
        conn.execute(text("CREATE TABLE projects (id VARCHAR(36) PRIMARY KEY, user_id VARCHAR(36))"))
        conn.execute(text("INSERT INTO users (id) VALUES ('u1'), ('u2'), ('u3')"))
        conn.execute(text("INSERT INTO projects (id, user_id) VALUES ('p1', 'u1')"))
        conn.execute(
            text(
                "CREATE TABLE project_collaborators ("
                "id VARCHAR(36) PRIMARY KEY, "
                "project_id VARCHAR(36) NOT NULL REFERENCES projects(id) ON DELETE CASCADE, "
                "user_id VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
                "invitee_email VARCHAR(255), "
                "token_hash VARCHAR(64) UNIQUE, "
                "expires_at TIMESTAMP, "
                "role VARCHAR(32) NOT NULL, "
                "status VARCHAR(32) NOT NULL, "
                "invited_by VARCHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE, "
                "invited_at TIMESTAMP NOT NULL, "
                "accepted_at TIMESTAMP)"
            )
        )
        conn.execute(
            text(
                "INSERT INTO project_collaborators "
                "(id, project_id, user_id, invitee_email, token_hash, role, status, invited_by, invited_at) "
                "VALUES "
                "('c1', 'p1', 'u2', 'u2@example.com', 'tok1', 'freelancer', 'accepted', 'u1', '2026-01-01 00:00:00'), "
                "('c2', 'p1', 'u3', 'u3@example.com', 'tok2', 'freelancer', 'pending', 'u1', '2026-01-02 00:00:00')"
            )
        )

    # First migration run
    database.init_db()

    with temp_engine.begin() as conn:
        info = conn.execute(text("PRAGMA table_info(project_collaborators)")).fetchall()
        user_col = next(row for row in info if row[1] == "user_id")
        assert user_col[3] == 0  # now nullable

        rows = conn.execute(
            text("SELECT id, project_id, user_id, invitee_email, token_hash, status FROM project_collaborators ORDER BY id")
        ).fetchall()
        assert rows == [
            ("c1", "p1", "u2", "u2@example.com", "tok1", "accepted"),
            ("c2", "p1", "u3", "u3@example.com", "tok2", "pending"),
        ]

        # Insert a new record with NULL user_id
        conn.execute(
            text(
                "INSERT INTO project_collaborators "
                "(id, project_id, user_id, invitee_email, token_hash, role, status, invited_by, invited_at) "
                "VALUES ('c3', 'p1', NULL, 'new@example.com', 'tok3', 'freelancer', 'pending', 'u1', '2026-01-03 00:00:00')"
            )
        )

    # Second migration run (idempotency)
    database.init_db()
    import pytest
    from sqlalchemy.exc import IntegrityError

    with temp_engine.begin() as conn:
        count = conn.execute(text("SELECT COUNT(*) FROM project_collaborators")).scalar()
        assert count == 3

        # Foreign keys intact & zero violations
        assert conn.execute(text("PRAGMA foreign_key_check(project_collaborators)")).fetchall() == []
        fk_tables = {row[2] for row in conn.execute(text("PRAGMA foreign_key_list(project_collaborators)")).fetchall()}
        assert fk_tables == {"projects", "users"}

        # token_hash UNIQUE index & constraint preserved
        indexes = conn.execute(text("PRAGMA index_list(project_collaborators)")).fetchall()
        assert any(idx[2] == 1 for idx in indexes)  # at least one unique index (token_hash)

    with pytest.raises(IntegrityError):
        with temp_engine.begin() as conn:
            conn.execute(
                text(
                    "INSERT INTO project_collaborators "
                    "(id, project_id, user_id, invitee_email, token_hash, role, status, invited_by, invited_at) "
                    "VALUES ('c4', 'p1', NULL, 'dup@example.com', 'tok1', 'freelancer', 'pending', 'u1', '2026-01-04 00:00:00')"
                )
            )
    temp_engine.dispose()


def test_unregistered_email_invitation_accepted_via_dashboard_id():
    from fastapi.testclient import TestClient
    from app.core.database import init_db
    from app.main import app

    init_db()
    client = TestClient(app)
    client_email = f"dash_client_{uuid4().hex[:8]}@example.com"
    free_email = f"dash_free_{uuid4().hex[:8]}@example.com"

    c_reg = client.post(
        "/api/v1/auth/register",
        json={"email": client_email, "password": "Password123!", "full_name": "Dash Client"},
    )
    assert c_reg.status_code == 201
    c_tok = c_reg.json()["access_token"]
    assert client.post(
        "/api/v1/auth/select-role",
        headers={"Authorization": f"Bearer {c_tok}"},
        json={"account_role": "client"},
    ).status_code == 200

    proj = client.post(
        "/api/v1/projects",
        headers={"Authorization": f"Bearer {c_tok}"},
        json={"name": "Dash Invite Project"},
    )
    assert proj.status_code == 201
    proj_id = proj.json()["id"]

    # Client invites unregistered email
    inv = client.post(
        f"/api/v1/projects/{proj_id}/invitations",
        headers={"Authorization": f"Bearer {c_tok}"},
        json={"email": free_email},
    )
    assert inv.status_code == 201
    inv_id = inv.json()["id"]

    # Freelancer registers later
    f_reg = client.post(
        "/api/v1/auth/register",
        json={"email": free_email, "password": "Password123!", "full_name": "Dash Freelancer"},
    )
    assert f_reg.status_code == 201
    f_tok = f_reg.json()["access_token"]
    assert client.post(
        "/api/v1/auth/select-role",
        headers={"Authorization": f"Bearer {f_tok}"},
        json={"account_role": "freelancer"},
    ).status_code == 200

    # Freelancer sees pending invitation on dashboard and accepts by ID
    my_invs = client.get("/api/v1/collaboration/invitations", headers={"Authorization": f"Bearer {f_tok}"})
    assert my_invs.status_code == 200
    assert any(i["id"] == inv_id and i["status"] == "pending" for i in my_invs.json())

    acc = client.post(
        f"/api/v1/collaboration/invitations/{inv_id}/accept",
        headers={"Authorization": f"Bearer {f_tok}"},
    )
    assert acc.status_code == 200
    assert acc.json()["status"] == "accepted"

    # Duplicate accept returns 409
    dup = client.post(
        f"/api/v1/collaboration/invitations/{inv_id}/accept",
        headers={"Authorization": f"Bearer {f_tok}"},
    )
    assert dup.status_code == 409

    # Freelancer can now access the shared project
    shared = client.get(f"/api/v1/projects/{proj_id}", headers={"Authorization": f"Bearer {f_tok}"})
    assert shared.status_code == 200
