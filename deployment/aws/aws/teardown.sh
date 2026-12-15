#!/usr/bin/env bash
# Deletes everything aws/bootstrap.sh created (instance, disk, Elastic IP, security group, key pair).
# Download backups first: scp -r ubuntu@HOST:/opt/liwa/backups ./backups
set -euo pipefail
cd "$(dirname "$0")/.."
. ./.deploy-state
aws_() { aws --region "$REGION" "$@"; }

read -r -p "Permanently delete instance $INSTANCE_ID ($HOST) and its data in $REGION? Type 'delete': " answer
[ "$answer" = delete ] || { echo "Cancelled."; exit 1; }

aws_ ec2 disassociate-address --public-ip "$HOST" >/dev/null 2>&1 || true
aws_ ec2 terminate-instances --instance-ids "$INSTANCE_ID" >/dev/null
aws_ ec2 wait instance-terminated --instance-ids "$INSTANCE_ID"
aws_ ec2 release-address --allocation-id "$ALLOCATION_ID"
aws_ ec2 delete-security-group --group-id "$SECURITY_GROUP"
aws_ ec2 delete-key-pair --key-name "$KEY_NAME"
rm -f .deploy-state
echo "✓ Removed."
