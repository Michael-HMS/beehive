/*        //this is deployment code DO NOT DELETE
const axios = require('axios');

const getLogs = async (req, res) => {
    try {
        const [api1, api2] = await Promise.all([
            axios.get(process.env.SESSIONS_API_URL),  // sessions
            axios.get(process.env.ABUSE_API_URL)   // abuse scores
        ]);


        // Normalize API 1 logs (sessions)
        const sessionLogs = Array.isArray(api1.data) ? api1.data.map(log => ({
            time: log.timestamp,
            ipAddress: log.src_ip,
            sessionID: log.session
        })) : [];

        // Normalize API 2 logs (abuse scores)
        const abuseLogs = Array.isArray(api2.data) ? api2.data.map(log => ({
            abuse_country: log.abuse_country,
            abuse_score: log.abuse_score
        })) : [];

        res.json({ sessionLogs, abuseLogs });
    } catch (err) {
        console.error("Error fetching logs:", err.message);
        res.status(500).json({ error: err.message });
    }
};

module.exports = { getLogs };
*/

// Code version that runs with data coming from CSV files temporarily,
// but also supports fetching from URLs when env vars are set to http(s) endpoints.

const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const axios = require('axios');

const readCSV = (filePath) => {
  return new Promise((resolve, reject) => {
    const results = [];

    fs.createReadStream(filePath)
      .on('error', reject)
      .pipe(csv())
      .on('data', (data) => results.push(data))
      .on('end', () => resolve(results));
  });
};

const isHttpUrl = (value) => typeof value === 'string' && /^https?:\/\//i.test(value);

const resolveDataPath = (maybePath, fallbackAbsolutePath) => {
  if (typeof maybePath !== 'string' || maybePath.trim() === '') {
    return fallbackAbsolutePath;
  }

  if (path.isAbsolute(maybePath)) {
    return maybePath;
  }

  const projectRoot = path.resolve(__dirname, '..');
  return path.resolve(projectRoot, maybePath);
};

const getLogs = async (req, res) => {
  try {
    const projectRoot = path.resolve(__dirname, '..');
    const defaultSessionsCsv = path.resolve(projectRoot, 'data', 'Cowrie_Json_Sessions.csv');
    const defaultAbuseCsv = path.resolve(projectRoot, 'data', 'OSINT_Report.csv');

    const sessionsSource = process.env.SESSIONS_API_URL;
    const abuseSource = process.env.ABUSE_API_URL;

    const [sessionsData, abuseData] = await Promise.all([
      isHttpUrl(sessionsSource)
        ? axios.get(sessionsSource).then((r) => (Array.isArray(r.data) ? r.data : []))
        : readCSV(resolveDataPath(sessionsSource, defaultSessionsCsv)),
      isHttpUrl(abuseSource)
        ? axios.get(abuseSource).then((r) => (Array.isArray(r.data) ? r.data : []))
        : readCSV(resolveDataPath(abuseSource, defaultAbuseCsv))
    ]);



    // Normalize sessions
    const sessionLogs = sessionsData.map(log => ({
      time: log.timestamp,
      ipAddress: log.src_ip,
      sessionID: log.session
    }));

    // Normalize abuse
    const abuseLogs = abuseData.map(log => ({
      abuse_country: log.abuse_country,
      abuse_score: Number(log.abuse_score)
    }));


    res.json({ sessionLogs, abuseLogs });
  } catch (err) {
    console.error('CSV read error:', err);
    res.status(500).json({ error: err?.message || 'Internal Server Error' });
  }
};


module.exports = { getLogs };



