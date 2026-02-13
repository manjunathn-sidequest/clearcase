/* server.js */
const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const cors = require('cors');
const axios = require('axios');
const crypto = require('crypto');
const path = require('path');

const app = express();
app.use(cors());
app.use(bodyParser.json());

app.use(express.static(path.join(__dirname, 'public')));

// 1. Database Connection
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '', // Default XAMPP password is empty
    database: 'clearcase_db'
});

db.connect(err => {
    if (err) console.error('Database connection failed:', err);
    else console.log('Connected to MySQL Database');
});

// 2. Submit Complaint Route
app.post('/submit', async (req, res) => {
    const { complaint } = req.body;
    
    // Generate unique ID (e.g., CC-a1b2)
    const uid = 'CC-' + crypto.randomBytes(2).toString('hex');

    try {
        // Call n8n AI Agent
        // REPLACE THIS URL WITH YOUR ACTUAL N8N WEBHOOK URL
        const n8nUrl = 'https://manjunath2n7.app.n8n.cloud/webhook/analyze'; 
        
        const aiResponse = await axios.post(n8nUrl, { complaint });
        const aiData = aiResponse.data; // Expecting { genuine, priority, days }

        // Logic: Only store if genuine
        if (aiData.genuine) {
            const sql = 'INSERT INTO complaints (complaint_uid, complaint_text, genuinity, priority, days_to_solve) VALUES (?, ?, ?, ?, ?)';
            db.query(sql, [uid, complaint, true, aiData.priority, aiData.days], (err, result) => {
                if (err) return res.status(500).json({ error: err });
                res.json({ success: true, uid: uid, message: "Complaint Logged", data: aiData });
            });
        } else {
             res.json({ success: false, message: "Complaint marked as not genuine by AI." });
        }

    } catch (error) {
        console.error("AI Error:", error);
        // Fallback if AI fails (store as medium priority)
        const sql = 'INSERT INTO complaints (complaint_uid, complaint_text, genuinity, priority, days_to_solve) VALUES (?, ?, ?, ?, ?)';
        db.query(sql, [uid, complaint, true, 'Medium', 7], (err, result) => {
            res.json({ success: true, uid: uid, message: "Logged (AI Offline)" });
        });
    }
});

// 3. Track Complaint (Student)
app.get('/track/:uid', (req, res) => {
    const sql = 'SELECT * FROM complaints WHERE complaint_uid = ?';
    db.query(sql, [req.params.uid], (err, results) => {
        if (results.length > 0) res.json(results[0]);
        else res.status(404).json({ message: "Not found" });
    });
});

// 4. Admin: Get All Complaints
app.get('/admin/complaints', (req, res) => {
    const sql = 'SELECT * FROM complaints ORDER BY created_at DESC';
    db.query(sql, (err, results) => {
        res.json(results);
    });
});

// 5. Admin: Reply/Resolve
app.post('/admin/resolve', (req, res) => {
    const { uid, reply } = req.body;
    // When admin acts, status becomes Pending Approval
    const sql = 'UPDATE complaints SET admin_reply = ?, status = "Pending Approval" WHERE complaint_uid = ?';
    db.query(sql, [reply, uid], (err, result) => {
        res.json({ success: true });
    });
});

// 6. Student: Approve Resolution
app.post('/student/approve', (req, res) => {
    const { uid } = req.body;
    const sql = 'UPDATE complaints SET status = "Resolved" WHERE complaint_uid = ?';
    db.query(sql, [uid], (err, result) => {
        res.json({ success: true });
    });
});

// 7. Check Escalation (Mock Mailer)
app.get('/check-escalation', (req, res) => {
    // In a real app, this runs daily via cron job
    const sql = 'SELECT * FROM complaints WHERE status != "Resolved"';
    db.query(sql, (err, results) => {
        let escalated = [];
        const now = new Date();
        results.forEach(c => {
            const dueDate = new Date(c.created_at);
            dueDate.setDate(dueDate.getDate() + c.days_to_solve);
            
            if (now > dueDate) {
                // Here we would send an email using 'nodemailer'
                console.log(`ESCALATION MAIL TO PRINCIPAL: Complaint ${c.complaint_uid} is overdue.`);
                escalated.push(c.complaint_uid);
            }
        });
        res.json({ escalated_count: escalated.length, escalated_ids: escalated });
    });
});

app.listen(3000, () => {
    console.log('Server running on port 3000');
});