#!/usr/bin/env bash
# Creates the Liwa Systems API host on AWS EC2 with the AWS CLI:
#   - imports your existing SSH public key (no new private key is created)
#   - security group: SSH from your current IP only; HTTP/HTTPS from anywhere
#   - Ubuntu 24.04 instance with Docker (aws/user-data.sh), encrypted gp3 disk, IMDSv2
#   - Elastic IP, so DNS records survive restarts
# Writes the result to ../.deploy-state for deploy.sh.
#
# Usage: ./aws/bootstrap.sh            (default region eu-north-1, Stockholm)
#   Other regions: AWS_REGION=me-central-1 ./aws/bootstrap.sh (UAE is opt-in).
#   Accounts limited to a home region can only use that region.
set -euo pipefail

cd "$(dirname "$0")/.."
REGION="${AWS_REGION:-eu-north-1}"
NAME="${STACK_NAME:-liwa-systems}"
INSTANCE_TYPE="${INSTANCE_TYPE:-t3.small}"
DISK_GB="${DISK_GB:-30}"
PUBKEY="${SSH_PUBLIC_KEY:-$HOME/.ssh/id_ed25519.pub}"
KEY_NAME="${NAME}-deploy"
STATE_FILE=".deploy-state"
aws_() { aws --region "$REGION" "$@"; }

command -v aws >/dev/null || { echo "Install the AWS CLI first: brew install awscli" >&2; exit 1; }
aws sts get-caller-identity >/dev/null || { echo "Sign in first: aws login (browser) or aws configure (access keys)" >&2; exit 1; }
[ -f "$PUBKEY" ] || { echo "SSH public key not found: $PUBKEY (set SSH_PUBLIC_KEY)" >&2; exit 1; }
if [ -f "$STATE_FILE" ]; then
  echo "$STATE_FILE already exists. A host was created before; delete the file only if that host is gone." >&2
  exit 1
fi

echo "→ Region $REGION, instance $INSTANCE_TYPE"

AMI=$(aws_ ssm get-parameter \
  --name /aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id \
  --query Parameter.Value --output text)
echo "→ Ubuntu 24.04 AMI $AMI"

if ! aws_ ec2 describe-key-pairs --key-names "$KEY_NAME" >/dev/null 2>&1; then
  aws_ ec2 import-key-pair --key-name "$KEY_NAME" --public-key-material "fileb://$PUBKEY" >/dev/null
  echo "→ Imported SSH key as $KEY_NAME"
fi

VPC=$(aws_ ec2 describe-vpcs --filters Name=isDefault,Values=true --query 'Vpcs[0].VpcId' --output text)
[ "$VPC" != "None" ] || { echo "No default VPC in $REGION. Create one: aws ec2 create-default-vpc --region $REGION" >&2; exit 1; }

SG=$(aws_ ec2 describe-security-groups --filters Name=group-name,Values="$NAME" Name=vpc-id,Values="$VPC" \
  --query 'SecurityGroups[0].GroupId' --output text)
if [ "$SG" = "None" ]; then
  SG=$(aws_ ec2 create-security-group --group-name "$NAME" --vpc-id "$VPC" \
    --description "Liwa Systems API host" --query GroupId --output text)
  MYIP=$(curl -fsS https://checkip.amazonaws.com | tr -d '[:space:]')
  aws_ ec2 authorize-security-group-ingress --group-id "$SG" --ip-permissions \
    "IpProtocol=tcp,FromPort=22,ToPort=22,IpRanges=[{CidrIp=${MYIP}/32,Description=deployer-ssh}]" \
    "IpProtocol=tcp,FromPort=80,ToPort=80,IpRanges=[{CidrIp=0.0.0.0/0}],Ipv6Ranges=[{CidrIpv6=::/0}]" \
    "IpProtocol=tcp,FromPort=443,ToPort=443,IpRanges=[{CidrIp=0.0.0.0/0}],Ipv6Ranges=[{CidrIpv6=::/0}]" \
    "IpProtocol=udp,FromPort=443,ToPort=443,IpRanges=[{CidrIp=0.0.0.0/0}],Ipv6Ranges=[{CidrIpv6=::/0}]" >/dev/null
  echo "→ Security group $SG (SSH allowed from $MYIP only)"
fi

INSTANCE=$(aws_ ec2 run-instances \
  --image-id "$AMI" --instance-type "$INSTANCE_TYPE" --key-name "$KEY_NAME" \
  --security-group-ids "$SG" \
  --user-data file://aws/user-data.sh \
  --metadata-options HttpTokens=required,HttpEndpoint=enabled \
  --block-device-mappings "DeviceName=/dev/sda1,Ebs={VolumeSize=${DISK_GB},VolumeType=gp3,Encrypted=true,DeleteOnTermination=true}" \
  --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=$NAME},{Key=Project,Value=tatweer-hackathon}]" \
  --query 'Instances[0].InstanceId' --output text)
echo "→ Launched $INSTANCE, waiting until it is running…"
aws_ ec2 wait instance-running --instance-ids "$INSTANCE"

ALLOC=$(aws_ ec2 allocate-address --domain vpc \
  --tag-specifications "ResourceType=elastic-ip,Tags=[{Key=Name,Value=$NAME}]" \
  --query AllocationId --output text)
aws_ ec2 associate-address --instance-id "$INSTANCE" --allocation-id "$ALLOC" >/dev/null
IP=$(aws_ ec2 describe-addresses --allocation-ids "$ALLOC" --query 'Addresses[0].PublicIp' --output text)

cat >"$STATE_FILE" <<EOF
REGION=$REGION
INSTANCE_ID=$INSTANCE
SECURITY_GROUP=$SG
ALLOCATION_ID=$ALLOC
KEY_NAME=$KEY_NAME
HOST=$IP
EOF

DASHED=${IP//./-}
cat <<EOF

✓ Host ready at $IP (state saved to $STATE_FILE)

Next:
  1. DNS: add A records  roots-api.pagik.eu → $IP  and  flow-api.pagik.eu → $IP
     (no DNS access? use roots-api.$DASHED.sslip.io and flow-api.$DASHED.sslip.io)
  2. cp .env.example .env  and fill in the hostnames + FARMER_INVITE_CODE
  3. Wait ~2 minutes for Docker to install, then: ./deploy.sh
EOF
