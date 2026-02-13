/* public/script.js */
const API_URL = 'http://localhost:3000';

/* --- NAVIGATION --- */
function showSection(id) {
    document.getElementById('home').classList.add('hidden');
    document.getElementById('track').classList.add('hidden');
    document.getElementById(id).classList.remove('hidden');
}

/* --- STUDENT FUNCTIONS --- */
async function submitComplaint() {
    const text = document.getElementById('complaintInput').value;
    if(!text) return alert("Please write a complaint.");

    try {
        const res = await fetch(`${API_URL}/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ complaint: text })
        });
        const data = await res.json();
        
        if(data.success) {
            document.getElementById('resultArea').classList.remove('hidden');
            document.getElementById('uidDisplay').innerText = data.uid;
            document.getElementById('complaintInput').value = '';
        } else {
            alert(data.message);
        }
    } catch(e) { console.error(e); alert("Server Error"); }
}

async function trackComplaint() {
    const uid = document.getElementById('trackInput').value;
    const res = await fetch(`${API_URL}/track/${uid}`);
    
    if(res.status === 404) return alert("Invalid ID");
    
    const data = await res.json();
    document.getElementById('trackResult').classList.remove('hidden');
    document.getElementById('t_status').innerText = "Status: " + data.status;
    document.getElementById('t_priority').innerText = data.priority;
    document.getElementById('t_days').innerText = data.days_to_solve;
    document.getElementById('t_reply').innerText = data.admin_reply || "No reply yet.";

    // Show approve button if status is Pending Approval
    if(data.status === 'Pending Approval') {
        document.getElementById('approvalSection').classList.remove('hidden');
        localStorage.setItem('currentTrackUid', uid);
    } else {
        document.getElementById('approvalSection').classList.add('hidden');
    }
}

async function approveResolution() {
    const uid = localStorage.getItem('currentTrackUid');
    await fetch(`${API_URL}/student/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid })
    });
    alert("Case Closed! Thank you.");
    location.reload();
}

/* --- ADMIN FUNCTIONS --- */
function adminLogin() {
    const pass = document.getElementById('adminPass').value;
    if(pass === 'iamincharge') {
        document.getElementById('loginSection').classList.add('hidden');
        document.getElementById('dashboard').classList.remove('hidden');
        loadComplaints();
    } else {
        alert("Wrong Password");
    }
}

async function loadComplaints() {
    const res = await fetch(`${API_URL}/admin/complaints`);
    const data = await res.json();
    const list = document.getElementById('complaintsList');
    list.innerHTML = ''; // Clear list before adding new items

    data.forEach(c => {
        const div = document.createElement('div');
        div.className = 'card';
        div.style.padding = '15px';
        
        // FIXED: Only use this template literal. 
        // Removed the extra code below it that was causing the duplication.
        div.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items: center;">
                <strong style="font-size: 1.1em; color: var(--primary);">${c.complaint_uid}</strong>
                <span class="status-badge ${c.priority.toLowerCase()}">${c.priority}</span>
            </div>
            <p style="margin: 10px 0; color: #ddd;">${c.complaint_text}</p>
            <div style="border-top: 1px solid #333; padding-top: 10px; margin-top: 10px; font-size: 0.9em; color: #aaa;">
                Status: <strong style="color:white">${c.status}</strong> &nbsp;|&nbsp; 
                Due in: <strong style="color:white">${c.days_to_solve} days</strong>
            </div>
            <button onclick="openResolve('${c.complaint_uid}', '${c.complaint_text.replace(/'/g, "\\'")}')">Manage</button>
        `;

        list.appendChild(div);
    });
}

function openResolve(uid, text) {
    document.getElementById('resolveModal').classList.remove('hidden');
    document.getElementById('modalUid').innerText = uid;
    document.getElementById('modalText').innerText = text;
}

function closeModal() {
    document.getElementById('resolveModal').classList.add('hidden');
}

async function markUnsolved() { 
    const uid = document.getElementById('modalUid').innerText;
    const reply = document.getElementById('adminReplyText').value;
    
    if(!reply) return alert("Please write a reply.");

    await fetch(`${API_URL}/admin/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ uid, reply })
    });
    
    alert("Reply sent. Waiting for student approval.");
    document.getElementById('adminReplyText').value = ''; // Clear text area
    closeModal();
    loadComplaints();
}