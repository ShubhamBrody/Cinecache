# CineCache - Helpful Scripts

## Windows PowerShell Scripts

### Complete Setup (First Time)
```powershell
# Run this script for complete first-time setup
# Save as: setup.ps1

Write-Host "🎬 CineCache Setup Script" -ForegroundColor Cyan

# Check Node.js
Write-Host "`n1. Checking Node.js..." -ForegroundColor Yellow
if (Get-Command node -ErrorAction SilentlyContinue) {
    $nodeVersion = node --version
    Write-Host "✓ Node.js $nodeVersion installed" -ForegroundColor Green
} else {
    Write-Host "✗ Node.js not found. Please install from https://nodejs.org/" -ForegroundColor Red
    exit 1
}

# Check Ollama
Write-Host "`n2. Checking Ollama..." -ForegroundColor Yellow
if (Get-Command ollama -ErrorAction SilentlyContinue) {
    Write-Host "✓ Ollama installed" -ForegroundColor Green
    
    # Check if llama2 model exists
    $models = ollama list
    if ($models -match "llama2") {
        Write-Host "✓ llama2 model available" -ForegroundColor Green
    } else {
        Write-Host "! Pulling llama2 model..." -ForegroundColor Yellow
        ollama pull llama2
    }
} else {
    Write-Host "✗ Ollama not found. Please install from https://ollama.ai/" -ForegroundColor Red
    Write-Host "  After installation, run: ollama pull llama2" -ForegroundColor Yellow
    exit 1
}

# Install Dependencies
Write-Host "`n3. Installing dependencies..." -ForegroundColor Yellow
Write-Host "  Installing backend dependencies..." -ForegroundColor Gray
npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "✗ Backend installation failed" -ForegroundColor Red
    exit 1
}
Write-Host "✓ Backend dependencies installed" -ForegroundColor Green

Write-Host "  Installing frontend dependencies..." -ForegroundColor Gray
cd client
npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "✗ Frontend installation failed" -ForegroundColor Red
    exit 1
}
cd ..
Write-Host "✓ Frontend dependencies installed" -ForegroundColor Green

# Check .env file
Write-Host "`n4. Checking configuration..." -ForegroundColor Yellow
if (Test-Path ".env") {
    Write-Host "✓ .env file exists" -ForegroundColor Green
    Write-Host "! Please edit .env and add:" -ForegroundColor Yellow
    Write-Host "  - Your movie directory path" -ForegroundColor Gray
    Write-Host "  - Your TMDB API key" -ForegroundColor Gray
} else {
    Write-Host "! .env file not found" -ForegroundColor Yellow
    Write-Host "  Please create .env from .env.example" -ForegroundColor Gray
}

Write-Host "`n✓ Setup complete!" -ForegroundColor Green
Write-Host "`nNext steps:" -ForegroundColor Cyan
Write-Host "1. Edit .env with your settings" -ForegroundColor White
Write-Host "2. Run: npm run scan" -ForegroundColor White
Write-Host "3. Run: npm run dev" -ForegroundColor White
```

### Start Ollama Service
```powershell
# Start Ollama in background
# Save as: start-ollama.ps1

Write-Host "Starting Ollama service..." -ForegroundColor Cyan
Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden
Write-Host "✓ Ollama service started" -ForegroundColor Green
```

### Quick Start All Services
```powershell
# Start all required services
# Save as: start-all.ps1

Write-Host "🎬 Starting CineCache Services" -ForegroundColor Cyan

# Start Ollama
Write-Host "`nStarting Ollama..." -ForegroundColor Yellow
Start-Process -FilePath "ollama" -ArgumentList "serve" -WindowStyle Hidden
Start-Sleep -Seconds 2
Write-Host "✓ Ollama running" -ForegroundColor Green

# Start CineCache
Write-Host "`nStarting CineCache..." -ForegroundColor Yellow
npm run dev
```

### Scan Movies
```powershell
# Scan movie directory
# Save as: scan-movies.ps1

Write-Host "🎬 CineCache Movie Scanner" -ForegroundColor Cyan

# Check if Ollama is running
Write-Host "`nChecking Ollama..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:11434/api/tags" -Method Get -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "✓ Ollama is running" -ForegroundColor Green
    }
} catch {
    Write-Host "✗ Ollama is not running" -ForegroundColor Red
    Write-Host "  Please start Ollama: ollama serve" -ForegroundColor Yellow
    exit 1
}

# Run scanner
Write-Host "`nStarting movie scan..." -ForegroundColor Yellow
npm run scan
```

### Database Management
```powershell
# Database utilities
# Save as: db-utils.ps1

param(
    [string]$action = "backup"
)

$dbPath = ".\data\cinecache.db"

switch ($action) {
    "backup" {
        Write-Host "Backing up database..." -ForegroundColor Yellow
        $timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
        $backupPath = ".\data\cinecache_backup_$timestamp.db"
        Copy-Item $dbPath $backupPath
        Write-Host "✓ Backup created: $backupPath" -ForegroundColor Green
    }
    "restore" {
        Write-Host "Available backups:" -ForegroundColor Cyan
        Get-ChildItem ".\data\cinecache_backup_*.db" | Format-Table Name, LastWriteTime
        $backupName = Read-Host "Enter backup filename"
        $backupPath = ".\data\$backupName"
        if (Test-Path $backupPath) {
            Copy-Item $backupPath $dbPath -Force
            Write-Host "✓ Database restored from $backupName" -ForegroundColor Green
        } else {
            Write-Host "✗ Backup file not found" -ForegroundColor Red
        }
    }
    "reset" {
        Write-Host "⚠ This will delete all movie data!" -ForegroundColor Red
        $confirm = Read-Host "Type 'yes' to confirm"
        if ($confirm -eq "yes") {
            Remove-Item ".\data" -Recurse -Force
            Write-Host "✓ Database reset. Run 'npm run scan' to rebuild." -ForegroundColor Green
        } else {
            Write-Host "Cancelled" -ForegroundColor Yellow
        }
    }
    "info" {
        if (Test-Path $dbPath) {
            $dbSize = (Get-Item $dbPath).Length / 1MB
            Write-Host "Database Info:" -ForegroundColor Cyan
            Write-Host "  Path: $dbPath" -ForegroundColor White
            Write-Host "  Size: $([math]::Round($dbSize, 2)) MB" -ForegroundColor White
            Write-Host "  Last Modified: $((Get-Item $dbPath).LastWriteTime)" -ForegroundColor White
        } else {
            Write-Host "✗ Database not found" -ForegroundColor Red
        }
    }
    default {
        Write-Host "Usage: .\db-utils.ps1 -action [backup|restore|reset|info]" -ForegroundColor Yellow
    }
}
```

### Health Check
```powershell
# Check all services
# Save as: health-check.ps1

Write-Host "🎬 CineCache Health Check" -ForegroundColor Cyan

# Check Ollama
Write-Host "`n1. Ollama Service" -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:11434/api/tags" -Method Get -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "  ✓ Running" -ForegroundColor Green
    }
} catch {
    Write-Host "  ✗ Not running" -ForegroundColor Red
    Write-Host "    Start with: ollama serve" -ForegroundColor Gray
}

# Check Backend
Write-Host "`n2. Backend API" -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:5000/api/health" -Method Get -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "  ✓ Running" -ForegroundColor Green
    }
} catch {
    Write-Host "  ✗ Not running" -ForegroundColor Red
    Write-Host "    Start with: npm run server" -ForegroundColor Gray
}

# Check Frontend
Write-Host "`n3. Frontend" -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:5173" -Method Get -TimeoutSec 5
    if ($response.StatusCode -eq 200) {
        Write-Host "  ✓ Running" -ForegroundColor Green
    }
} catch {
    Write-Host "  ✗ Not running" -ForegroundColor Red
    Write-Host "    Start with: npm run client" -ForegroundColor Gray
}

# Check Database
Write-Host "`n4. Database" -ForegroundColor Yellow
if (Test-Path ".\data\cinecache.db") {
    Write-Host "  ✓ Exists" -ForegroundColor Green
} else {
    Write-Host "  ✗ Not found" -ForegroundColor Red
    Write-Host "    Create with: npm run scan" -ForegroundColor Gray
}

# Check .env
Write-Host "`n5. Configuration" -ForegroundColor Yellow
if (Test-Path ".env") {
    Write-Host "  ✓ .env file exists" -ForegroundColor Green
    
    $envContent = Get-Content ".env"
    $hasApiKey = $envContent | Select-String "TMDB_API_KEY=.+" -Quiet
    $hasMoviesPath = $envContent | Select-String "MOVIES_PATH=.+" -Quiet
    
    if ($hasApiKey) {
        Write-Host "  ✓ TMDB API key configured" -ForegroundColor Green
    } else {
        Write-Host "  ! TMDB API key missing" -ForegroundColor Yellow
    }
    
    if ($hasMoviesPath) {
        Write-Host "  ✓ Movies path configured" -ForegroundColor Green
    } else {
        Write-Host "  ! Movies path missing" -ForegroundColor Yellow
    }
} else {
    Write-Host "  ✗ .env file not found" -ForegroundColor Red
    Write-Host "    Create from .env.example" -ForegroundColor Gray
}

Write-Host "`n✓ Health check complete" -ForegroundColor Cyan
```

## Usage Examples

### First-Time Setup
```powershell
# Run the setup script
.\setup.ps1

# Edit .env file with your settings
notepad .env

# Scan your movies
.\scan-movies.ps1

# Start everything
.\start-all.ps1
```

### Daily Use
```powershell
# Quick start
npm run dev

# Or use the all-in-one script
.\start-all.ps1
```

### Maintenance
```powershell
# Backup database
.\db-utils.ps1 -action backup

# Check system health
.\health-check.ps1

# Rescan movies (new additions)
npm run scan
```

## Troubleshooting Scripts

### Clear Cache and Restart
```powershell
Write-Host "Clearing cache and restarting..." -ForegroundColor Yellow
Remove-Item ".\node_modules" -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item ".\client\node_modules" -Recurse -Force -ErrorAction SilentlyContinue
npm install
cd client; npm install; cd ..
Write-Host "✓ Cache cleared" -ForegroundColor Green
```

### Port Check
```powershell
Write-Host "Checking ports..." -ForegroundColor Yellow
netstat -ano | findstr ":5000"
netstat -ano | findstr ":5173"
netstat -ano | findstr ":11434"
```

## Notes

- Save these scripts in the root directory of CineCache
- Run PowerShell as Administrator if you encounter permission issues
- Use `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` if scripts are blocked
