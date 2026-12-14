#!/bin/sh
# UI screenshots of the local dev server into ~/gv-shots. Usage: RAFFLE=CODE WHEEL=CODE DRAWN=CODE scripts/shots.sh
exec > /home/coder/gv-shots.log 2>&1
B=${B:-http://localhost:3003}
D=/home/coder/gv-shots
rm -rf $D; mkdir -p $D
AB=agent-browser
$AB open $B/
$AB set viewport 390 844
$AB eval "localStorage.setItem('gv.theme','dark')"
$AB open $B/ ; sleep 2; $AB screenshot --full $D/home-dark.png
$AB open $B/g/$RAFFLE ; sleep 2; $AB screenshot --full $D/raffle-dark.png
$AB eval "localStorage.setItem('gv.theme','light')"
$AB open $B/g/$RAFFLE ; sleep 2; $AB screenshot --full $D/raffle-light.png
$AB open $B/g/$WHEEL ; sleep 2; $AB screenshot --full $D/wheel-light.png
$AB open $B/g/$DRAWN ; sleep 2; $AB screenshot --full $D/drawn-light.png
$AB eval "localStorage.setItem('gv.theme','dark')"
TOKEN=$(curl -s -X POST -H 'Content-Type: application/json' -d '{"password":"giveaways"}' $B/api/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')
$AB eval "localStorage.setItem('gv.adminToken','$TOKEN')"
$AB set viewport 1440 900
$AB open $B/admin ; sleep 2; $AB screenshot --full $D/admin-dark.png
$AB open $B/admin/g/$RAFFLE ; sleep 2; $AB screenshot --full $D/manage-raffle-dark.png
$AB find text "Reminders (" click; sleep 1; $AB screenshot --full $D/manage-reminders-dark.png
$AB open $B/admin/g/$WHEEL ; sleep 2; $AB screenshot --full $D/manage-wheel-dark.png
$AB set viewport 1600 900
$AB open $B/admin/g/$WHEEL/present ; sleep 2; $AB screenshot $D/present-wheel-dark.png
$AB open $B/admin/g/$RAFFLE/present ; sleep 2; $AB screenshot $D/present-raffle-dark.png
$AB close
echo DONE
