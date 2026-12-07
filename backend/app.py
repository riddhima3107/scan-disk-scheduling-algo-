
from flask import Flask, request, jsonify, send_from_directory
import subprocess
import json
import os

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FRONTEND_DIR = os.path.join(BASE_DIR, "..", "frontend")
C_PROGRAM = os.path.join(BASE_DIR, "scan.exe")

app = Flask(__name__, static_folder=FRONTEND_DIR,
            static_url_path="")

@app.route("/")
def home():
    return send_from_directory(FRONTEND_DIR, "index.html")


@app.route("/api/scan", methods=["POST"])
def run_scan():
    try:
        data = request.get_json()

        disk_size = int(data["diskSize"])
        head = int(data["head"])
        direction = data["direction"].lower()
        requests_list = data["requests"]

        if not isinstance(requests_list, list):
            return jsonify({"error": "Requests must be a list"}), 400

        if len(requests_list) > 100:
            return jsonify({"error": "Maximum 100 requests allowed"}), 400

        requests_list = [int(x) for x in requests_list]

        if not 1 <= disk_size <= 100000:
            return jsonify({"error": "Invalid disk size"}), 400

        if not 0 <= head < disk_size:
            return jsonify({"error": "Invalid head position"}), 400

        if direction not in ("left", "right"):
            return jsonify({"error": "Invalid direction"}), 400

        if any(x < 0 or x >= disk_size for x in requests_list):
            return jsonify({"error": "Request outside disk range"}), 400

        input_data = (
            f"{disk_size} {head} {direction} "
            f"{len(requests_list)}\n"
            + " ".join(map(str, requests_list))
            + "\n"
        )

        result = subprocess.run(
            [C_PROGRAM],
            input=input_data,
            capture_output=True,
            text=True,
            timeout=5,
            check=True
        )

        return jsonify(json.loads(result.stdout))

    except (KeyError, ValueError, TypeError):
        return jsonify({"error": "Invalid input"}), 400
    except FileNotFoundError:
        return jsonify({"error": "C program not compiled. Run gcc scan.c -o scan.exe"}), 500
    except subprocess.CalledProcessError:
        return jsonify({"error": "C program execution failed"}), 500
    except subprocess.TimeoutExpired:
        return jsonify({"error": "Algorithm execution timed out"}), 500
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)
