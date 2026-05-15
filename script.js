// State Management
let memos = JSON.parse(localStorage.getItem('memos')) || [];
const defaultCategories = [
    '人工呼吸器', 'NHF', '酸素療法', '呼吸生理', '解剖', 'アブレーション', 
    'ペースメーカー', '吸引', '聴診', '心電図', '疾患', '透析', 
    '薬', '敗血症', 'レントゲン', '薬剤', 'CE機器', 'オペ室'
];
let customCategories = JSON.parse(localStorage.getItem('custom_categories')) || [];
let currentEditId = null;
let currentImages = [];
let isDirty = false;

// DOM Elements
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');
const globalControls = document.getElementById('global-controls');
const memoTitleInput = document.getElementById('memo-title');
const memoPointsInput = document.getElementById('memo-points'); // Added
const memoDateInput = document.getElementById('memo-date');
const memoCategorySelect = document.getElementById('memo-category');
const memoSummaryInput = document.getElementById('memo-summary');
const memoContentInput = document.getElementById('memo-content');
const imageInput = document.getElementById('image-input');
const dropArea = document.getElementById('drop-area');
const imagePreviewContainer = document.getElementById('image-preview-container');
const saveBtn = document.getElementById('save-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');
const memoListContainer = document.getElementById('memo-list');
const categoryViewContainer = document.getElementById('category-view');
const dateViewContainer = document.getElementById('date-view');

// Modal Elements
const categoryModal = document.getElementById('category-modal');
const addCategoryBtn = document.getElementById('add-category-btn');
const confirmAddCategoryBtn = document.getElementById('confirm-add-category');
const cancelAddCategoryBtn = document.getElementById('cancel-add-category');
const newCategoryInput = document.getElementById('new-category-name');

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    const today = new Date().toISOString().split('T')[0];
    memoDateInput.value = today;
    updateCategoryOptions();
    restoreDraft();
    renderActiveTabContent();
});

// Category Management
function updateCategoryOptions() {
    const allCategories = [...defaultCategories, ...customCategories];
    memoCategorySelect.innerHTML = allCategories.map(cat => `<option value="${cat}">${cat}</option>`).join('');
}

addCategoryBtn.onclick = () => {
    categoryModal.classList.add('active');
    newCategoryInput.value = '';
    newCategoryInput.focus();
};

confirmAddCategoryBtn.onclick = () => {
    const newCat = newCategoryInput.value.trim();
    if (newCat && ![...defaultCategories, ...customCategories].includes(newCat)) {
        customCategories.push(newCat);
        localStorage.setItem('custom_categories', JSON.stringify(customCategories));
        updateCategoryOptions();
        memoCategorySelect.value = newCat;
    }
    categoryModal.classList.remove('active');
};

cancelAddCategoryBtn.onclick = () => categoryModal.classList.remove('active');

// Tab Switching
tabBtns.forEach(btn => {
    btn.onclick = () => {
        const targetTab = btn.getAttribute('data-tab');
        const activeTab = document.querySelector('.tab-content.active');
        if (activeTab.id === 'create-tab' && targetTab !== 'create-tab' && isDirty) {
            if (!confirm('保存されていない変更があります。移動しますか？')) return;
        }
        tabBtns.forEach(b => b.classList.toggle('active', b === btn));
        tabContents.forEach(c => c.classList.toggle('active', c.id === targetTab));
        renderActiveTabContent();
    };
});

function renderActiveTabContent() {
    const activeTabId = document.querySelector('.tab-content.active').id;
    if (activeTabId === 'create-tab') {
        globalControls.classList.add('hidden');
    } else {
        globalControls.classList.remove('hidden');
    }

    if (activeTabId === 'list-tab') renderMemoList();
    if (activeTabId === 'category-tab') renderCategoryView();
    if (activeTabId === 'date-tab') renderDateView();
    if (activeTabId !== 'create-tab' && !currentEditId) resetForm();
}

// Image Handling
dropArea.onclick = () => imageInput.click();
imageInput.onchange = (e) => handleFiles(e.target.files);
dropArea.ondragover = (e) => { e.preventDefault(); dropArea.classList.add('drag-over'); };
dropArea.ondragleave = () => dropArea.classList.remove('drag-over');
dropArea.ondrop = (e) => { e.preventDefault(); dropArea.classList.remove('drag-over'); handleFiles(e.dataTransfer.files); };

async function handleFiles(files) {
    for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) continue;
        const compressed = await compressImage(file);
        currentImages.push(compressed);
        isDirty = true; saveDraft(); renderImagePreviews();
    }
}

function compressImage(file, maxWidth = 1000, quality = 0.7) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (e) => {
            const img = new Image();
            img.src = e.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let { width, height } = img;
                if (width > maxWidth) { height = (maxWidth / width) * height; width = maxWidth; }
                canvas.width = width; canvas.height = height;
                canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/jpeg', quality));
            };
        };
    });
}

function renderImagePreviews() {
    imagePreviewContainer.innerHTML = currentImages.map((src, i) => `
        <div class="preview-item"><img src="${src}"><button class="remove-img" onclick="removeImage(${i})">×</button></div>
    `).join('');
}

function removeImage(index) {
    currentImages.splice(index, 1);
    isDirty = true; saveDraft(); renderImagePreviews();
}

// Save & Reset
saveBtn.onclick = () => {
    const title = memoTitleInput.value.trim();
    const points = memoPointsInput.value.trim(); // Added
    const summary = memoSummaryInput.value.trim();
    const content = memoContentInput.value.trim();
    if (!title && !content && !summary && !points) return alert('入力してください');

    const memoData = {
        id: currentEditId || Date.now(),
        title: title || '無題',
        date: memoDateInput.value,
        category: memoCategorySelect.value,
        points: points, // Added
        summary: summary,
        content: content,
        images: [...currentImages],
        updatedAt: new Date().toISOString()
    };

    const index = memos.findIndex(m => m.id === currentEditId);
    if (index !== -1) memos[index] = memoData;
    else memos.unshift(memoData);

    try {
        localStorage.setItem('memos', JSON.stringify(memos));
        clearDraft(); alert('保存しました'); resetForm();
        document.getElementById('tab-list').click();
    } catch (e) { alert('容量不足です'); }
};

function resetForm() {
    currentEditId = null; currentImages = []; isDirty = false;
    memoTitleInput.value = ''; memoPointsInput.value = ''; memoSummaryInput.value = ''; memoContentInput.value = '';
    memoDateInput.value = new Date().toISOString().split('T')[0];
    imagePreviewContainer.innerHTML = '';
    saveBtn.textContent = '保存する';
    cancelEditBtn.classList.add('hidden');
    clearDraft();
}

cancelEditBtn.onclick = () => {
    if (isDirty && !confirm('編集を破棄しますか？')) return;
    resetForm();
    document.getElementById('tab-list').click();
};

// Rendering Logic
function getFilteredAndSortedMemos() {
    const filter = searchInput.value.toLowerCase();
    const mode = sortSelect.value;
    let filtered = memos.filter(m => 
        (m.title && m.title.toLowerCase().includes(filter)) || 
        (m.points && m.points.toLowerCase().includes(filter)) || // Added
        (m.summary && m.summary.toLowerCase().includes(filter)) || 
        (m.content && m.content.toLowerCase().includes(filter))
    );
    return filtered.sort((a, b) => {
        if (mode === 'newest') return new Date(b.date) - new Date(a.date);
        if (mode === 'oldest') return new Date(a.date) - new Date(b.date);
        if (mode === 'title') return a.title.localeCompare(b.title);
        if (mode === 'category') return a.category.localeCompare(b.category);
        return 0;
    });
}

function createMemoCard(memo) {
    const pointsHtml = memo.points ? `<div class="card-points" style="font-size: 0.85rem; color: #475569; margin-bottom: 0.5rem; background: #fffbeb; padding: 0.4rem 0.6rem; border-radius: 6px; border: 1px solid #fde68a;"><strong>要点:</strong> ${escapeHtml(memo.points)}</div>` : '';
    const summaryHtml = memo.summary ? `<div class="card-summary" style="font-weight: 600; font-size: 0.9rem; color: #1e293b; margin: 0.5rem 0; background: #f8fafc; padding: 0.5rem; border-radius: 4px; border-left: 3px solid var(--primary-color);">${escapeHtml(memo.summary)}</div>` : '';
    
    return `
        <div class="memo-card" onclick="loadMemoForEdit(${memo.id})">
            <div class="card-top"><span class="card-title">${escapeHtml(memo.title)}</span><span class="card-tag">${memo.category}</span></div>
            <div class="card-date">${memo.date}</div>
            ${pointsHtml}
            ${summaryHtml}
            <div class="card-excerpt">${escapeHtml(memo.content)}</div>
            ${memo.images?.length ? `<div class="memo-card-images">${memo.images.map(img => `<img src="${img}" class="memo-card-thumb">`).join('')}</div>` : ''}
            <div style="text-align:right; margin-top:8px;"><button class="danger-btn" onclick="event.stopPropagation(); deleteMemo(${memo.id})">削除</button></div>
        </div>
    `;
}

function renderMemoList() {
    const sorted = getFilteredAndSortedMemos();
    memoListContainer.innerHTML = sorted.length ? sorted.map(m => createMemoCard(m)).join('') : '<div class="empty-state">ありません</div>';
}

function renderCategoryView() {
    const filtered = getFilteredAndSortedMemos();
    const groups = filtered.reduce((acc, m) => {
        acc[m.category] = acc[m.category] || [];
        acc[m.category].push(m);
        return acc;
    }, {});
    categoryViewContainer.innerHTML = Object.keys(groups).sort().map(cat => `
        <div class="group-section">
            <div class="group-header">${cat} (${groups[cat].length})</div>
            <div class="memo-grid">${groups[cat].map(m => createMemoCard(m)).join('')}</div>
        </div>
    `).join('') || '<div class="empty-state">一致するメモがありません</div>';
}

function renderDateView() {
    const filtered = getFilteredAndSortedMemos();
    const groups = filtered.reduce((acc, m) => {
        acc[m.date] = acc[m.date] || [];
        acc[m.date].push(m);
        return acc;
    }, {});
    dateViewContainer.innerHTML = Object.keys(groups).sort((a,b) => b.localeCompare(a)).map(date => `
        <div class="group-section">
            <div class="group-header">${date} (${groups[date].length})</div>
            <div class="memo-grid">${groups[date].map(m => createMemoCard(m)).join('')}</div>
        </div>
    `).join('') || '<div class="empty-state">一致するメモがありません</div>';
}

function loadMemoForEdit(id) {
    const memo = memos.find(m => m.id === id);
    if (!memo) return;
    currentEditId = memo.id; memoTitleInput.value = memo.title; 
    memoPointsInput.value = memo.points || ''; // Added
    memoDateInput.value = memo.date;
    memoCategorySelect.value = memo.category; 
    memoSummaryInput.value = memo.summary || '';
    memoContentInput.value = memo.content;
    currentImages = [...(memo.images || [])]; renderImagePreviews();
    saveBtn.textContent = '更新する'; cancelEditBtn.classList.remove('hidden');
    isDirty = false; document.getElementById('tab-create').click();
}

function deleteMemo(id) {
    if (!confirm('削除しますか？')) return;
    memos = memos.filter(m => m.id !== id);
    localStorage.setItem('memos', JSON.stringify(memos));
    renderActiveTabContent();
}

// Events
[memoTitleInput, memoPointsInput, memoSummaryInput, memoContentInput, memoDateInput, memoCategorySelect].forEach(el => el.oninput = () => { isDirty = true; saveDraft(); });
searchInput.oninput = renderActiveTabContent;
sortSelect.onchange = renderActiveTabContent;

function saveDraft() {
    localStorage.setItem('note_draft', JSON.stringify({
        title: memoTitleInput.value, 
        points: memoPointsInput.value, // Added
        date: memoDateInput.value, 
        category: memoCategorySelect.value, 
        summary: memoSummaryInput.value,
        content: memoContentInput.value, 
        images: currentImages, currentEditId
    }));
}

function restoreDraft() {
    const d = JSON.parse(localStorage.getItem('note_draft'));
    if (d && (d.title || d.points || d.summary || d.content || d.images.length)) {
        memoTitleInput.value = d.title; 
        memoPointsInput.value = d.points || ''; // Added
        memoDateInput.value = d.date;
        memoCategorySelect.value = d.category; 
        memoSummaryInput.value = d.summary || '';
        memoContentInput.value = d.content;
        currentImages = d.images; currentEditId = d.currentEditId;
        if (currentEditId) { saveBtn.textContent = '更新する'; cancelEditBtn.classList.remove('hidden'); }
        renderImagePreviews(); isDirty = true;
    }
}

function clearDraft() { localStorage.removeItem('note_draft'); isDirty = false; }
function escapeHtml(s) { if(!s) return ''; const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
window.onbeforeunload = (e) => { if (isDirty) { e.preventDefault(); e.returnValue = ''; } };
