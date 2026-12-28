"""Exercise the HTTP workflow against a migrated, isolated PostgreSQL database.

Provision two active Platform accounts first. Never target a production database.
Only synthetic records are created; reruns create distinct users and institutions.
"""
import json
import os
import uuid
from datetime import datetime, timedelta, timezone
from urllib.error import HTTPError
from urllib.request import Request, urlopen

base = os.environ.get("SMOKE_BASE_URL", "http://127.0.0.1:8080").rstrip("/")


def call(method, path, data=None, token=None, expected=200):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    request = Request(base + path, data=json.dumps(data).encode() if data is not None else None,
                      headers=headers, method=method)
    try:
        with urlopen(request, timeout=20) as response:
            status, body = response.status, response.read()
    except HTTPError as error:
        status, body = error.code, error.read()
    assert status == expected, f"{method} {path}: expected {expected}, got {status}"
    return json.loads(body) if body else None


suffix = uuid.uuid4().hex[:10]
platform = call("POST", "/api/staff/sessions", {
    "username": os.environ["SMOKE_STAFF_USERNAME"],
    "password": os.environ["SMOKE_STAFF_PASSWORD"],
})["token"]
branch = call("POST", "/api/staff/branches", {"name": "Synthetic branch " + suffix}, platform, 201)
institution = call("POST", "/api/staff/institutions", {
    "name": "Synthetic college " + suffix, "university": "Synthetic university", "branchId": branch["id"]
}, platform, 201)
users = []
for index, role in enumerate(["Branch", "Branch", "Central", "Central"]):
    username, password = f"smoke-{suffix}-{index}", "synthetic-test-only-482971"
    user = call("POST", "/api/staff/users", {
        "username": username, "password": password, "role": role,
        "branchId": branch["id"] if role == "Branch" else None
    }, platform, 201)
    token = call("POST", "/api/staff/sessions", {"username": username, "password": password})["token"]
    users.append((user["id"], token))

receipt = call("POST", "/api/student/complaints", {
    "category": "Academic", "institutionId": institution["id"], "title": "Synthetic grade appeal",
    "description": "Synthetic record for automated workflow verification only.",
    "name": "PRIVATE-SYNTHETIC-NAME", "phone": "0790000000",
    "secretCode": "482971", "confirmSecretCode": "482971"
}, expected=201)
student = call("POST", "/api/student/sessions", {
    "trackingNumber": receipt["trackingNumber"], "secretCode": "482971"
})["token"]
cases = call("GET", "/api/staff/complaints", token=platform)
case_id = next(c["id"] for c in cases if c["trackingNumber"] == receipt["trackingNumber"])
path = "/api/staff/complaints/" + case_id
detail = call("GET", path, token=platform)["complaint"]
call("POST", path + "/status", {"status": "Branch", "version": detail["version"],
     "ownerId": users[0][0], "deputyId": users[1][0]}, platform, 400)
detail = call("PUT", path + "/qualification", {
    "category": "Academic", "legalAnswer": "Synthetic procedural response.", "version": detail["version"]
}, platform)
detail = call("POST", path + "/status", {"status": "Branch", "version": detail["version"],
              "ownerId": users[0][0], "deputyId": users[1][0]}, platform)
branch_token = users[0][1]
assert any(c["id"] == case_id for c in call("GET", "/api/staff/complaints", token=branch_token))
call("POST", path + "/messages", {"body": "PRIVATE-INTERNAL-NOTE", "isInternal": True}, branch_token, 204)
view = call("GET", "/api/student/complaint", token=student)
assert all(text not in json.dumps(view) for text in ["PRIVATE-INTERNAL-NOTE", "PRIVATE-SYNTHETIC-NAME", "0790000000"])
detail = call("GET", path, token=branch_token)["complaint"]
call("POST", path + "/status", {"status": "Closed", "message": "Not allowed", "version": detail["version"]}, branch_token, 400)
detail = call("POST", path + "/status", {"status": "Info", "message": "Supply a synthetic detail.", "version": detail["version"]}, branch_token)
call("POST", "/api/student/messages", {"body": "Here is the synthetic requested detail."}, student, 204)
detail = call("GET", path, token=branch_token)["complaint"]
assert detail["status"] == "Branch"
detail = call("POST", path + "/status", {"status": "Central", "version": detail["version"],
              "ownerId": users[2][0], "deputyId": users[3][0]}, branch_token)
call("GET", path, token=branch_token, expected=404)
central = users[2][1]
assert any(c["id"] == case_id for c in call("GET", "/api/staff/complaints", token=central))
letter = {"recipient": "Synthetic administration", "body": "Synthetic letter.", "destination": "Administration",
          "deadline": (datetime.now(timezone.utc) + timedelta(days=20)).isoformat(),
          "shareIdentity": True, "shareDocuments": False}
call("POST", path + "/correspondence", letter, central, 400)
call("PUT", "/api/student/consents", {"administration": True, "branch": False, "mediator": False, "parliament": False}, student, 204)
call("POST", path + "/correspondence", letter, central, 201)
call("GET", "/api/staff/correspondence/overdue", token=central)
file = call("POST", "/api/staff/advocacy", {
    "title": "Synthetic advocacy", "publicSummary": "PRIVATE-SUMMARY-MUST-NOT-EXPORT", "complaintIds": [case_id]
}, central, 201)
export = call("GET", "/api/staff/advocacy/" + file["id"] + "/export", token=central)
assert export["complaintCount"] == 1
assert all(text not in json.dumps(export) for text in [case_id, receipt["trackingNumber"], "PRIVATE-", "0790000000"])
call("GET", "/api/staff/indicators", token=central)
call("GET", "/api/staff/indicators", token=platform)
detail = call("GET", path, token=platform)["complaint"]
call("POST", path + "/status", {"status": "Closed", "message": "Synthetic closure.", "version": detail["version"]}, platform)
call("POST", "/api/student/messages", {"body": "I object to this synthetic closure."}, student, 204)
assert call("GET", "/api/student/complaint", token=student)["status"] == "Review"
assert call("GET", path + "/audit", token=platform)
call("POST", "/api/sessions/logout", token=student, expected=204)
call("GET", "/api/student/complaint", token=student, expected=401)
print("PostgreSQL API smoke passed: intake, scopes, privacy, qualification, referrals, correspondence, advocacy, reopening, audit, logout.")
