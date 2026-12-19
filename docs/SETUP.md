# Windows setup
Open the extracted repository in VS Code. In PowerShell run
```powershell
cd backend
python -m app.local
```
Visit http://127.0.0.1:8000/api/v1/health and expect status ok. Open another terminal at the root and run
```powershell
cd backend
python demo.py
python -m unittest discover -s tests -v
```
The demo saves attempts. Tests use disposable databases. Set $env:ILLUSION_DB to a new writable filename before startup for a clean profile. RETEST_DAYS accepts a positive integer. ILLUSION_TOKEN optionally gates all routes except health with a shared bearer token. Set it in both terminals if used. Environment variables are read from the shell. The example file is a reference only.

## FastAPI option
Stop the offline server first. From backend/ with internet access run
```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1
```
Interactive docs at http://127.0.0.1:8000/docs and schema at /openapi.json. From repo root the optional container build is docker build -f backend/Dockerfile -t illusion-local . and run with docker run --rm -p 127.0.0.1:8000:8000 illusion-local (ephemeral data). Do not publish the demo server.
