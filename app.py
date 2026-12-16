"""
Shrivo — local-first restaurant POS / billing.
Data lives in browser IndexedDB (static/js/Db.js).
Flask only serves HTML templates and static assets.
"""
import os
from flask import Flask, send_from_directory, abort

BASE = os.path.dirname(os.path.abspath(__file__))
TEMPLATES = os.path.join(BASE, "templates")
STATIC = os.path.join(BASE, "static")

app = Flask(
    __name__,
    static_folder=STATIC,
    static_url_path="/static",
)

# Never expose the interactive debugger to end users.
app.config["DEBUG"] = False
app.config["PROPAGATE_EXCEPTIONS"] = False


def _html(name: str):
    path = os.path.join(TEMPLATES, name)
    if not os.path.isfile(path):
        abort(404)
    # Serve as a plain file so JS template literals are never processed by Jinja.
    return send_from_directory(TEMPLATES, name)


@app.route("/")
def home():
    return _html("index.html")


@app.route("/login")
@app.route("/login.html")
def login():
    return _html("login.html")


@app.route("/console")
@app.route("/console.html")
def console():
    return _html("console.html")


@app.route("/billing")
@app.route("/billing.html")
def billing():
    return _html("billing.html")


@app.route("/accountant")
@app.route("/accountant.html")
def accountant():
    return _html("accountant.html")


@app.route("/users")
@app.route("/users.html")
def users():
    return _html("users.html")


@app.route("/terms")
@app.route("/privacy")
def legal_stub():
    return (
        "<!DOCTYPE html><html><head><meta charset='utf-8'><title>Shrivo</title>"
        "<style>body{font-family:system-ui;background:#101010;color:#f4f4f4;"
        "display:grid;place-items:center;min-height:100vh;margin:0}"
        "a{color:#8b7cff}</style></head><body>"
        "<div><h1>Coming soon</h1><p><a href='/login'>Back to sign in</a></p></div>"
        "</body></html>"
    ), 200, {"Content-Type": "text/html; charset=utf-8"}


@app.route("/helpline")
@app.route("/helpline.html")
def helpline():
    return _html("helpline.html")


@app.route("/favicon.ico")
def favicon():
    logo = os.path.join(STATIC, "assets", "logo.svg")
    if os.path.isfile(logo):
        return send_from_directory(os.path.join(STATIC, "assets"), "logo.svg")
    abort(404)


@app.errorhandler(404)
def not_found(_e):
    return _html("login.html"), 404


@app.errorhandler(500)
def server_error(_e):
    return (
        "<!DOCTYPE html><html><body style='font-family:system-ui;background:#101010;"
        "color:#f4f4f4;display:grid;place-items:center;min-height:100vh'>"
        "<div><h1>Something went wrong</h1><p><a href='/' style='color:#8b7cff'>Home</a></p></div>"
        "</body></html>"
    ), 500


if __name__ == "__main__":
    # debug=False avoids the Werkzeug PIN / interactive console screen.
    app.run(debug=False, host="0.0.0.0", port=5000, use_reloader=False)
