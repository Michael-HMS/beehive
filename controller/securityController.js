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

//code version that runs with data coming from csv file temporarily

const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');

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

const getLogs = async (req, res) => {
  try {

    const sessionsPath = path.resolve(process.env.SESSIONS_API_URL);
    const abusePath = path.resolve(process.env.ABUSE_API_URL);

    const [sessionsData, abuseData] = await Promise.all([
      readCSV(sessionsPath),
      readCSV(abusePath)
    ]);

    console.log('Abuse country column:', abuseData.map(log => log.abuse_country));///////////////////////////



    // Normalize sessions CSV
    const sessionLogs = sessionsData.map(log => ({
      time: log.timestamp,
      ipAddress: log.src_ip,
      sessionID: log.session
    }));

    // Normalize abuse CSV
    const abuseLogs = abuseData.map(log => ({
      abuse_country: log.abuse_country,
      abuse_score: Number(log.abuse_score)
    }));


    res.json({ sessionLogs, abuseLogs });
  } catch (err) {
    console.error('CSV read error:', err);
    res.status(500).json({ error: 'Internal Server Error' });
  }
};


module.exports = { getLogs };



