#!/bin/bash
# cloud-init for the Liwa Systems API host (Ubuntu 24.04 LTS).
# Installs Docker from Ubuntu's own archive, adds swap for image builds,
# rotates container logs and schedules a daily SQLite backup.
set -euxo pipefail
export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y docker.io docker-compose-v2 sqlite3 rsync unattended-upgrades
systemctl enable --now docker
usermod -aG docker ubuntu

cat >/etc/docker/daemon.json <<'JSON'
{
  "log-driver": "json-file",
  "log-opts": { "max-size": "10m", "max-file": "5" },
  "live-restore": true
}
JSON
systemctl restart docker

# 2 GB swap so TypeScript builds don't run out of memory on small instances.
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >>/etc/fstab
fi

mkdir -p /opt/liwa/src /opt/liwa/backups /opt/liwa/scripts
chown -R ubuntu:ubuntu /opt/liwa

# Daily 03:15 UAE (23:15 UTC) database backup, kept for 14 days.
cat >/etc/cron.d/liwa-backup <<'CRON'
15 23 * * * root /opt/liwa/scripts/backup.sh >>/var/log/liwa-backup.log 2>&1
CRON

touch /var/lib/cloud/instance/liwa-ready
