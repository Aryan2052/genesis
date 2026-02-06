#!/bin/bash

echo "🚀 Genesis Blockchain Monitor - Setup Script"
echo "============================================="
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 18+ first."
    exit 1
fi

echo "✅ Node.js version: $(node -v)"

# Check PostgreSQL
if ! command -v psql &> /dev/null; then
    echo "⚠️  PostgreSQL CLI not found. Make sure PostgreSQL is installed."
else
    echo "✅ PostgreSQL is available"
fi

echo ""
echo "📦 Installing dependencies..."
npm install

echo ""
echo "📝 Setting up environment file..."
if [ ! -f .env ]; then
    cp .env.example .env
    echo "✅ Created .env file - PLEASE EDIT IT with your credentials!"
else
    echo "⚠️  .env file already exists, skipping..."
fi

echo ""
echo "🗄️  Database setup..."
read -p "Do you want to create and migrate the database now? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "Creating database..."
    createdb genesis_events 2>/dev/null || echo "Database might already exist"
    
    echo "Running migrations..."
    npm run migrate
    
    echo "✅ Database setup complete!"
fi

echo ""
echo "============================================="
echo "✨ Setup Complete!"
echo ""
echo "Next steps:"
echo "1. Edit .env file with your API keys and credentials"
echo "2. Run 'npm run dev' to start in development mode"
echo "3. Run 'npm run watch' for auto-reload during development"
echo ""
echo "See README.md for detailed documentation"
