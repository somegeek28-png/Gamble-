#!/bin/bash
# Start backend server in background
cd "$(dirname "$0")/backend" && npm start &
BACKEND_PID=$!

# Start frontend server (this will be the exposed port)
cd "$(dirname "$0")/frontend" && npm run dev

# Cleanup on exit
trap "kill $BACKEND_PID" EXIT
