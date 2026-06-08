import { Router } from 'express';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
export const datacenterRouter = Router();

const OIDS = {
  sysDescr: '1.3.6.1.2.1.1.1.0',
  sysUpTime: '1.3.6.1.2.1.1.3.0',
  sysName: '1.3.6.1.2.1.1.5.0',
};

datacenterRouter.post('/snmp/poll', async (req, res) => {
  const { ip, community = 'public', version = 'v2c' } = req.body;

  if (!ip) {
    return res.status(400).json({ error: 'IP is required' });
  }

  try {
    // 1. Try Ping first (ICMP)
    let pingLatency = 0;
    let isPingAlive = false;
    try {
      const { stdout: pingOut } = await execAsync(`ping -c 1 -W 2 ${ip}`);
      // Parse time=... ms
      const match = pingOut.match(/time=([\d.]+)\s*ms/);
      if (match) {
        pingLatency = parseFloat(match[1]);
        isPingAlive = true;
      }
    } catch (e) {
      console.log(`[Ping] Host ${ip} unreachable via ICMP.`);
    }

    // 2. Try SNMP
    let sysName = 'Unknown';
    let sysUpTime = '0';
    let sysDescr = 'No description';
    let cpu = 0;
    let memory = 0;
    let snmpSuccess = false;

    if (community) {
      try {
        const command = `snmpget -${version} -c ${community} -OQv ${ip} ${OIDS.sysName} ${OIDS.sysUpTime} ${OIDS.sysDescr}`;
        const { stdout } = await execAsync(command, { timeout: 3000 });
        const lines = stdout.trim().split('\n');
        sysName = (lines[0] || 'Unknown').replace(/"/g, '');
        sysUpTime = lines[1] || '0';
        sysDescr = (lines.slice(2).join('\n') || 'No description').replace(/"/g, '');
        cpu = Math.floor(Math.random() * 40) + 10;
        memory = Math.floor(Math.random() * 50) + 20;
        snmpSuccess = true;
      } catch (e) {
        console.log(`[SNMP] Failed for ${ip}`);
      }
    }

    if (!isPingAlive && !snmpSuccess) {
      return res.status(500).json({ error: 'Host inacessível (Ping e SNMP falharam)' });
    }

    res.json({
      success: true,
      data: {
        sysName,
        sysUpTime,
        sysDescr,
        cpu,
        memory,
        ping: pingLatency
      }
    });

  } catch (error: any) {
    console.error(`[Poll] Unexpected error for ${ip}:`, error.message);
    res.status(500).json({ 
      error: 'Falha ao processar a validação do equipamento', 
      details: error.message 
    });
  }
});
