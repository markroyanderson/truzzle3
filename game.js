// Truzzle - Complete Game with Drag & Drop
// 365 Pre-generated Puzzles with Mobile Support

class TruzzleGame {
    constructor() {
        this.puzzleData = null;
        this.currentPuzzle = null;
        this.grid = [];
        this.pieces = [];
        this.selectedPieceIndex = null;
        
        // Drag state
        this.isDragging = false;
        this.draggedPieceIndex = null;
        this.draggedFromBoard = false;
        this.dragStartPos = { x: 0, y: 0 };
        this.dragGhost = null;
        this.dragThreshold = 8;
        this.hasMovedPastThreshold = false;
        this.scrollLockY = 0;
        
        this.init();
    }
    
    async init() {
        await this.loadPuzzles();
        this.loadStats();
        this.loadTodaysPuzzle();
        this.setupEventListeners();
        this.renderGrid();
        this.renderPieces();
    }
    
    async loadPuzzles() {
        try {
            const response = await fetch('puzzles.json');
            this.puzzleData = await response.json();
            console.log(`Loaded ${this.puzzleData.puzzles.length} puzzles`);
        } catch (error) {
            console.error('Failed to load puzzles:', error);
            alert('Failed to load puzzle data. Please refresh the page.');
        }
    }
    
    loadTodaysPuzzle() {
        const startDate = new Date('2026-01-01');
        const today = new Date();
        const dayOfYear = Math.floor((today - startDate) / (1000 * 60 * 60 * 24)) + 1;
        const puzzleIndex = ((dayOfYear - 1) % 365);
        
        this.currentPuzzle = this.puzzleData.puzzles[puzzleIndex];
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const dayName = dayNames[today.getDay()];
        
        document.getElementById('day-display').textContent = 
            `${dayName} - ${this.currentPuzzle.difficultyName}`;
        document.getElementById('day-number').textContent = puzzleIndex + 1;
        
        this.loadLevel(this.currentPuzzle);
    }
    
    loadLevel(puzzle) {
        const { gridSize } = puzzle;
        
        this.grid = Array(gridSize.rows).fill(null).map(() => 
            Array(gridSize.cols).fill(null)
        );
        
        // Place locked pieces
        puzzle.lockedPieces.forEach(lp => {
            const shape = this.puzzleData.pieceShapes[lp.pieceIndex];
            const pattern = this.transformPattern(shape.pattern, lp.rotation, false);
            
            for (let r = 0; r < pattern.length; r++) {
                for (let c = 0; c < pattern[0].length; c++) {
                    if (pattern[r][c] === 1) {
                        const gr = lp.position.row + r;
                        const gc = lp.position.col + c;
                        if (gr < gridSize.rows && gc < gridSize.cols) {
                            this.grid[gr][gc] = {
                                pieceIndex: lp.pieceIndex,
                                color: shape.color,
                                locked: true
                            };
                        }
                    }
                }
            }
        });
        
        // Setup available pieces
        this.pieces = puzzle.availablePieces.map(pieceIndex => ({
            index: pieceIndex,
            shape: this.puzzleData.pieceShapes[pieceIndex],
            rotation: 0,
            flipped: false,
            placed: false,
            boardPosition: null
        }));
    }
    
    setupEventListeners() {
        // Modal controls
        document.getElementById('reset-btn').addEventListener('click', () => this.resetLevel());
        document.getElementById('help-btn').addEventListener('click', () => this.showModal('help-modal'));
        document.getElementById('stats-btn').addEventListener('click', () => this.showStatsModal());
	document.getElementById('hint-btn').addEventListener('click', () => this.showHint());
        
        document.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.hideModal(e.target.dataset.modal);
            });
        });
        
        document.getElementById('close-victory').addEventListener('click', () => {
            this.hideModal('victory-modal');
        });
        
        // Rotate/Flip controls
        document.getElementById('rotate-btn').addEventListener('click', () => this.rotateSelected());
        document.getElementById('flip-btn').addEventListener('click', () => this.flipSelected());
        
        // Setup drag listeners (will be added to pieces dynamically)
    }
    
    renderGrid() {
        const gridContainer = document.getElementById('grid-container');
        const { gridSize } = this.currentPuzzle;
        
        gridContainer.innerHTML = '';
        gridContainer.style.gridTemplateColumns = `repeat(${gridSize.cols}, 42px)`;
        gridContainer.style.gridTemplateRows = `repeat(${gridSize.rows}, 42px)`;
        
        for (let row = 0; row < gridSize.rows; row++) {
            for (let col = 0; col < gridSize.cols; col++) {
                const cell = document.createElement('div');
                cell.className = 'grid-cell';
                cell.dataset.row = row;
                cell.dataset.col = col;
                
                const cellData = this.grid[row][col];
                if (cellData) {
                    cell.classList.add('filled');
                    cell.classList.add(`color-${cellData.color}`);
                    if (cellData.locked) {
                        cell.classList.add('locked');
                    } else {
                        // Add pointer events for dragging placed pieces
                        this.addDragListeners(cell, null, true);
                    }
                }
                
                gridContainer.appendChild(cell);
            }
        }
    }
    
    renderPieces() {
        const piecesList = document.getElementById('pieces-list');
        piecesList.innerHTML = '';
        
        this.pieces.forEach((piece, index) => {
            if (piece.placed) return; // Don't show placed pieces
            
            const pieceElement = document.createElement('div');
            pieceElement.className = 'piece';
            pieceElement.dataset.pieceIndex = index;
            
            if (this.selectedPieceIndex === index) {
                pieceElement.classList.add('selected');
            }
            
            const pieceName = document.createElement('div');
            pieceName.className = 'piece-name';
            pieceName.textContent = piece.shape.name;
            pieceElement.appendChild(pieceName);
            
            const pieceGrid = this.createPiecePreview(piece);
            pieceElement.appendChild(pieceGrid);
            
            // Add drag listeners
            this.addDragListeners(pieceElement, index, false);
            
            // Click to select
            pieceElement.addEventListener('click', (e) => {
                if (!this.isDragging) {
                    this.selectedPieceIndex = index;
                    this.renderPieces();
                }
            });
            
            piecesList.appendChild(pieceElement);
        });
    }
    
    createPiecePreview(piece) {
        const pattern = this.transformPattern(piece.shape.pattern, piece.rotation, piece.flipped);
        const pieceGrid = document.createElement('div');
        pieceGrid.className = 'piece-grid';
        pieceGrid.style.gridTemplateColumns = `repeat(${pattern[0].length}, 20px)`;
        
        pattern.forEach(row => {
            row.forEach(cell => {
                const cellDiv = document.createElement('div');
                cellDiv.className = 'piece-cell';
                if (cell === 1) {
                    cellDiv.classList.add(`color-${piece.shape.color}`);
                }
                pieceGrid.appendChild(cellDiv);
            });
        });
        
        return pieceGrid;
    }
    
    // === DRAG & DROP FUNCTIONALITY ===
    
    addDragListeners(element, pieceIndex, isOnBoard) {
        element.addEventListener('pointerdown', (e) => this.handlePointerDown(e, pieceIndex, isOnBoard));
    }
    
    handlePointerDown(e, pieceIndex, isOnBoard) {
        // Prevent if it's a locked piece
        if (isOnBoard) {
            const row = parseInt(e.currentTarget.dataset.row);
            const col = parseInt(e.currentTarget.dataset.col);
            const cellData = this.grid[row][col];
            if (cellData && cellData.locked) return;
            
            // Find which piece this cell belongs to
            pieceIndex = this.findPieceIndexAtCell(row, col);
            if (pieceIndex === null) return;
        }
        
        e.preventDefault();
        e.stopPropagation();
        
        const piece = this.pieces[pieceIndex];
        if (!piece || piece.placed && !isOnBoard) return;
        
        // Capture pointer
        e.currentTarget.setPointerCapture(e.pointerId);
        
        this.dragStartPos = { x: e.clientX, y: e.clientY };
        this.draggedPieceIndex = pieceIndex;
        this.draggedFromBoard = isOnBoard;
        this.hasMovedPastThreshold = false;
        
        // Add move and up listeners
        const moveHandler = (e) => this.handlePointerMove(e);
        const upHandler = (e) => this.handlePointerUp(e, moveHandler, upHandler);
        
        document.addEventListener('pointermove', moveHandler);
        document.addEventListener('pointerup', upHandler);
        document.addEventListener('pointercancel', upHandler);
    }
    
    handlePointerMove(e) {
        if (this.draggedPieceIndex === null) return;
        
        const dx = e.clientX - this.dragStartPos.x;
        const dy = e.clientY - this.dragStartPos.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        // Check drag threshold
        if (!this.hasMovedPastThreshold && distance < this.dragThreshold) {
            return;
        }
        
        if (!this.hasMovedPastThreshold) {
            this.hasMovedPastThreshold = true;
            this.startDrag();
        }
        
        if (this.isDragging) {
            this.updateDrag(e);
        }
    }
    
    handlePointerUp(e, moveHandler, upHandler) {
        document.removeEventListener('pointermove', moveHandler);
        document.removeEventListener('pointerup', upHandler);
        document.removeEventListener('pointercancel', upHandler);
        
        if (this.isDragging) {
            this.endDrag(e);
        }
        
        this.draggedPieceIndex = null;
        this.draggedFromBoard = false;
        this.hasMovedPastThreshold = false;
    }
    
    startDrag() {
        this.isDragging = true;
        const piece = this.pieces[this.draggedPieceIndex];
        
        // Lock scroll on mobile
        this.scrollLockY = window.scrollY;
        document.body.classList.add('dragging');
        document.body.style.top = `-${this.scrollLockY}px`;
        
        // If dragging from board, remove it
        if (this.draggedFromBoard && piece.boardPosition) {
            this.removePieceFromGrid(this.draggedPieceIndex);
            piece.placed = false;
            piece.boardPosition = null;
        }
        
        // Create drag ghost
        this.dragGhost = this.createDragGhost(piece);
        document.body.appendChild(this.dragGhost);
        
        this.renderPieces();
        this.renderGrid();
    }
    
    updateDrag(e) {
        if (!this.dragGhost) return;
        
        this.dragGhost.style.left = e.clientX + 'px';
        this.dragGhost.style.top = e.clientY + 'px';
        
        // Update preview
        this.updateDragPreview(e);
    }
    
    endDrag(e) {
        this.isDragging = false;
        
        // Unlock scroll
        document.body.classList.remove('dragging');
        document.body.style.top = '';
        window.scrollTo(0, this.scrollLockY);
        
        // Remove ghost
        if (this.dragGhost) {
            this.dragGhost.remove();
            this.dragGhost = null;
        }
        
        // Clear preview
        this.clearPreview();
        
        // Determine drop target
        const dropTarget = this.getDropTarget(e);
        
        if (dropTarget.type === 'grid' && dropTarget.valid) {
            // Place on grid
            this.placePieceOnGrid(this.draggedPieceIndex, dropTarget.row, dropTarget.col);
        } else if (dropTarget.type === 'dock') {
            // Piece returns to dock (already removed if from board)
            const piece = this.pieces[this.draggedPieceIndex];
            piece.placed = false;
            piece.boardPosition = null;
        }
        
        this.renderPieces();
        this.renderGrid();
        this.checkVictory();
    }
    
    createDragGhost(piece) {
        const ghost = document.createElement('div');
        ghost.className = 'drag-ghost';
        ghost.appendChild(this.createPiecePreview(piece));
        return ghost;
    }
    
    updateDragPreview(e) {
        this.clearPreview();
        
        const gridRect = document.getElementById('grid-container').getBoundingClientRect();
        const piece = this.pieces[this.draggedPieceIndex];
        
        // Check if over grid
        if (e.clientX >= gridRect.left && e.clientX <= gridRect.right &&
            e.clientY >= gridRect.top && e.clientY <= gridRect.bottom) {
            
            const cellSize = 42;
            const col = Math.floor((e.clientX - gridRect.left) / (cellSize + 2));
            const row = Math.floor((e.clientY - gridRect.top) / (cellSize + 2));
            
            if (row >= 0 && row < this.currentPuzzle.gridSize.rows &&
                col >= 0 && col < this.currentPuzzle.gridSize.cols) {
                
                const valid = this.canPlacePiece(piece, row, col);
                this.showPreview(piece, row, col, valid);
            }
        }
    }
    
    showPreview(piece, row, col, valid) {
        const pattern = this.transformPattern(piece.shape.pattern, piece.rotation, piece.flipped);
        const className = valid ? 'preview-valid' : 'preview-invalid';
        
        for (let r = 0; r < pattern.length; r++) {
            for (let c = 0; c < pattern[0].length; c++) {
                if (pattern[r][c] === 1) {
                    const gr = row + r;
                    const gc = col + c;
                    
                    if (gr >= 0 && gr < this.currentPuzzle.gridSize.rows &&
                        gc >= 0 && gc < this.currentPuzzle.gridSize.cols) {
                        const cell = document.querySelector(`[data-row="${gr}"][data-col="${gc}"]`);
                        if (cell) {
                            cell.classList.add(className);
                        }
                    }
                }
            }
        }
    }
    
    clearPreview() {
        document.querySelectorAll('.grid-cell').forEach(cell => {
            cell.classList.remove('preview-valid', 'preview-invalid');
        });
    }
    
    getDropTarget(e) {
        const gridRect = document.getElementById('grid-container').getBoundingClientRect();
        const dockRect = document.getElementById('pieces-dock').getBoundingClientRect();
        
        // Check if dropped on dock
        if (e.clientX >= dockRect.left && e.clientX <= dockRect.right &&
            e.clientY >= dockRect.top && e.clientY <= dockRect.bottom) {
            return { type: 'dock' };
        }
        
        // Check if dropped on grid
        if (e.clientX >= gridRect.left && e.clientX <= gridRect.right &&
            e.clientY >= gridRect.top && e.clientY <= gridRect.bottom) {
            
            const cellSize = 42;
            const col = Math.floor((e.clientX - gridRect.left) / (cellSize + 2));
            const row = Math.floor((e.clientY - gridRect.top) / (cellSize + 2));
            
            const piece = this.pieces[this.draggedPieceIndex];
            const valid = this.canPlacePiece(piece, row, col);
            
            return { type: 'grid', row, col, valid };
        }
        
        return { type: 'dock' };
    }
    
    // === PIECE MANIPULATION ===
    
    transformPattern(pattern, rotation, flipped) {
        let result = pattern.map(row => [...row]);
        
        if (flipped) {
            result = result.map(row => row.reverse());
        }
        
        for (let r = 0; r < rotation; r++) {
            result = this.rotatePattern(result);
        }
        
        return result;
    }
    
    rotatePattern(pattern) {
        const rows = pattern.length;
        const cols = pattern[0].length;
        const rotated = Array(cols).fill(null).map(() => Array(rows).fill(0));
        
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                rotated[c][rows - 1 - r] = pattern[r][c];
            }
        }
        
        return rotated;
    }
    
    rotateSelected() {
        if (this.selectedPieceIndex !== null) {
            const piece = this.pieces[this.selectedPieceIndex];
            if (!piece.placed) {
                piece.rotation = (piece.rotation + 1) % 4;
                this.renderPieces();
            }
        }
    }
    
    flipSelected() {
        if (this.selectedPieceIndex !== null) {
            const piece = this.pieces[this.selectedPieceIndex];
            if (!piece.placed) {
                piece.flipped = !piece.flipped;
                this.renderPieces();
            }
        }
    }
    
    canPlacePiece(piece, row, col) {
        const pattern = this.transformPattern(piece.shape.pattern, piece.rotation, piece.flipped);
        
        for (let r = 0; r < pattern.length; r++) {
            for (let c = 0; c < pattern[0].length; c++) {
                if (pattern[r][c] === 1) {
                    const gr = row + r;
                    const gc = col + c;
                    
                    if (gr >= this.currentPuzzle.gridSize.rows || 
                        gc >= this.currentPuzzle.gridSize.cols) {
                        return false;
                    }
                    
                    if (this.grid[gr][gc] !== null) {
                        return false;
                    }
                }
            }
        }
        
        return true;
    }
    
    placePieceOnGrid(pieceIndex, row, col) {
        const piece = this.pieces[pieceIndex];
        const pattern = this.transformPattern(piece.shape.pattern, piece.rotation, piece.flipped);
        
        for (let r = 0; r < pattern.length; r++) {
            for (let c = 0; c < pattern[0].length; c++) {
                if (pattern[r][c] === 1) {
                    this.grid[row + r][col + c] = {
                        pieceIndex,
                        color: piece.shape.color,
                        locked: false
                    };
                }
            }
        }
        
        piece.placed = true;
        piece.boardPosition = { row, col };
    }
    
    removePieceFromGrid(pieceIndex) {
        for (let r = 0; r < this.grid.length; r++) {
            for (let c = 0; c < this.grid[0].length; c++) {
                if (this.grid[r][c] && this.grid[r][c].pieceIndex === pieceIndex && !this.grid[r][c].locked) {
                    this.grid[r][c] = null;
                }
            }
        }
    }
    
    findPieceIndexAtCell(row, col) {
        const cellData = this.grid[row][col];
        if (!cellData || cellData.locked) return null;
        return cellData.pieceIndex;
    }
    
    checkVictory() {
        for (let r = 0; r < this.currentPuzzle.gridSize.rows; r++) {
            for (let c = 0; c < this.currentPuzzle.gridSize.cols; c++) {
                if (this.grid[r][c] === null) {
                    return false;
                }
            }
        }
        
        this.saveCompletion();
        this.showModal('victory-modal');
        return true;
    }
    
    resetLevel() {
        this.loadLevel(this.currentPuzzle);
        this.selectedPieceIndex = null;
        this.renderGrid();
        this.renderPieces();
    }

    showHint() {
        const unplacedPiece = this.pieces.find(p => !p.placed);
        if (!unplacedPiece) {
            alert('All pieces are placed!');
            return;
        }
        
        const { gridSize } = this.currentPuzzle;
        for (let r = 0; r < gridSize.rows; r++) {
            for (let c = 0; c < gridSize.cols; c++) {
                if (this.canPlacePiece(unplacedPiece, r, c)) {
                    alert(`Try placing the ${unplacedPiece.shape.name} piece at row ${r + 1}, column ${c + 1}`);
                    return;
                }
            }
        }
        
        alert('Try rotating or flipping the pieces!');
    }
    
    // === STATS ===
    
    loadStats() {
        const statsJson = localStorage.getItem('truzzle-stats');
        this.stats = statsJson ? JSON.parse(statsJson) : {
            totalPlayed: 0,
            totalSolved: 0,
            currentStreak: 0,
            maxStreak: 0,
            lastPlayedDate: null,
            completedDates: []
        };
    }
    
    saveStats() {
        localStorage.setItem('truzzle-stats', JSON.stringify(this.stats));
    }
    
    saveCompletion() {
        const today = new Date().toISOString().split('T')[0];
        
        if (!this.stats.completedDates.includes(today)) {
            this.stats.completedDates.push(today);
            this.stats.totalSolved++;
            
            const yesterday = new Date();
            yesterday.setDate(yesterday.getDate() - 1);
            const yesterdayStr = yesterday.toISOString().split('T')[0];
            
            if (this.stats.lastPlayedDate === yesterdayStr || this.stats.lastPlayedDate === null) {
                this.stats.currentStreak++;
            } else {
                this.stats.currentStreak = 1;
            }
            
            this.stats.maxStreak = Math.max(this.stats.maxStreak, this.stats.currentStreak);
            this.stats.lastPlayedDate = today;
            
            this.saveStats();
        }
    }
    
    showStatsModal() {
        document.getElementById('total-played').textContent = this.stats.totalPlayed || 0;
        document.getElementById('total-solved').textContent = this.stats.totalSolved || 0;
        document.getElementById('current-streak').textContent = this.stats.currentStreak || 0;
        document.getElementById('max-streak').textContent = this.stats.maxStreak || 0;
        
        this.showModal('stats-modal');
    }
    
    showModal(modalId) {
        document.getElementById(modalId).classList.remove('hidden');
    }
    
    hideModal(modalId) {
        document.getElementById(modalId).classList.add('hidden');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    new TruzzleGame();
});
