#!/bin/sh
# Builds the local data from the databases when needed, then starts the dashboard.
#   REFRESH_ON_START=auto    build only when there is no data yet (default)
#   REFRESH_ON_START=always  rebuild on every container start
#   REFRESH_ON_START=never   never build; start with the existing data
set -eu
cd /app

DATA=validatietool/data/dashboard_actlists
MODE="${REFRESH_ON_START:-auto}"

needs_build() {
    case "$MODE" in
        always) return 0 ;;
        never)  return 1 ;;
        *)      [ -z "$(ls -A "$DATA" 2>/dev/null)" ] ;;
    esac
}

if needs_build; then
    echo "==> Building dashboard data from the databases"
    python -B validatietool/controle_dashboard.py --ververs
    python -B validatietool/start_dashboard.py --alleen-verversen
    python -B validatietool/koppel_overheidsorganen.py --uitvoer tmp/orgaankoppeling
    python -B validatietool/ververs_overzicht.py
    python -B validatietool/bouw_grafiekcache.py
    echo "==> Data ready"
fi

exec python -B validatietool/start_dashboard.py --geen-browser --host 0.0.0.0 --poort 8780
