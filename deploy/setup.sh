#!/bin/bash
set -e

# =============================================================================
# Moltbots.cloud Production Setup Script
# Run as root on a fresh Ubuntu 24.04 server
# =============================================================================

DOMAIN="moltbots.cloud"
EMAIL="iarick.vigasi@gmail.com"  # For Let's Encrypt notifications
APP_DIR="/opt/moltbots"

echo "=========================================="
echo "  Moltbots.cloud Production Setup"
echo "=========================================="

# -----------------------------------------------------------------------------
# 1. System Update
# -----------------------------------------------------------------------------
echo "[1/8] Updating system..."
apt update && apt upgrade -y

# -----------------------------------------------------------------------------
# 2. Install Dependencies
# -----------------------------------------------------------------------------
echo "[2/8] Installing dependencies..."
apt install -y curl git build-essential nginx certbot python3-certbot-nginx ufw

# -----------------------------------------------------------------------------
# 3. Install Docker
# -----------------------------------------------------------------------------
echo "[3/8] Installing Docker..."
if ! command -v docker &> /dev/null; then
    curl -fsSL https://get.docker.com | sh
    systemctl enable docker
    systemctl start docker
    apt install -y docker-compose-plugin
fi

docker --version
docker compose version

# -----------------------------------------------------------------------------
# 4. Configure Firewall
# -----------------------------------------------------------------------------
echo "[4/8] Configuring firewall..."
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow ssh
ufw allow 80/tcp
ufw allow 443/tcp
ufw --force enable

# -----------------------------------------------------------------------------
# 5. Clone Repository
# -----------------------------------------------------------------------------
echo "[5/8] Setting up application..."
mkdir -p $APP_DIR
cd $APP_DIR

if [ ! -d ".git" ]; then
    echo "Enter your GitHub Personal Access Token:"
    read -s GITHUB_TOKEN
    git clone https://${GITHUB_TOKEN}@github.com/iarickvigasi/runclawd.git .
else
    git pull origin main
fi

# -----------------------------------------------------------------------------
# 6. Setup Environment
# -----------------------------------------------------------------------------
echo "[6/8] Setting up environment..."
if [ ! -f "docker/.env" ]; then
    cp deploy/.env.production docker/.env
    echo ""
    echo "=========================================="
    echo "  IMPORTANT: Edit docker/.env now!"
    echo "=========================================="
    echo "Run: nano $APP_DIR/docker/.env"
    echo "Fill in all the API keys and passwords"
    echo ""
    read -p "Press Enter after you've edited the .env file..."
fi

# -----------------------------------------------------------------------------
# 7. Setup Nginx & SSL
# -----------------------------------------------------------------------------
echo "[7/8] Setting up Nginx and SSL..."

# Copy nginx config
cp deploy/nginx.conf /etc/nginx/sites-available/$DOMAIN

# Create symlink
ln -sf /etc/nginx/sites-available/$DOMAIN /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

# Create certbot webroot
mkdir -p /var/www/certbot

# Test nginx config (will fail until we have certs, that's ok)
nginx -t 2>/dev/null || true

# Get SSL certificate
echo "Getting SSL certificate..."
certbot --nginx -d $DOMAIN -d www.$DOMAIN --non-interactive --agree-tos -m $EMAIL || {
    echo "SSL setup failed. You may need to:"
    echo "1. Make sure DNS is pointing to this server"
    echo "2. Run: certbot --nginx -d $DOMAIN -d www.$DOMAIN"
}

# Reload nginx
systemctl reload nginx

# -----------------------------------------------------------------------------
# 8. Build and Start Application
# -----------------------------------------------------------------------------
echo "[8/8] Building and starting application..."
cd $APP_DIR

# Build and start
docker compose -f docker/docker-compose.prod.yml build
docker compose -f docker/docker-compose.prod.yml up -d

# Wait for services
echo "Waiting for services to start..."
sleep 10

# Check status
docker compose -f docker/docker-compose.prod.yml ps

echo ""
echo "=========================================="
echo "  Setup Complete!"
echo "=========================================="
echo ""
echo "Your app should be running at: https://$DOMAIN"
echo ""
echo "Useful commands:"
echo "  View logs:     docker compose -f docker/docker-compose.prod.yml logs -f"
echo "  Restart:       docker compose -f docker/docker-compose.prod.yml restart"
echo "  Stop:          docker compose -f docker/docker-compose.prod.yml down"
echo "  Update:        git pull && docker compose -f docker/docker-compose.prod.yml up -d --build"
echo ""
