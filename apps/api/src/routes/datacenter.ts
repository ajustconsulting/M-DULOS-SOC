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
    // We poll sysName, sysUpTime and sysDescr as a proof of SNMP collection
    // In a real environment, you'd poll specific MIBs for CPU/RAM depending on the vendor.
    const command = `snmpget -${version} -c ${community} -OQv ${ip} ${OIDS.sysName} ${OIDS.sysUpTime} ${OIDS.sysDescr}`;
    
    // We add timeout so it doesn't hang forever
    const { stdout } = await execAsync(command, { timeout: 3000 });
    
    const lines = stdout.trim().split('\n');
    
    // snmpget returns one line per OID requested if -OQv is used.
    // However, sysDescr might span multiple lines, so we parse carefully.
    const sysName = lines[0] || 'Unknown';
    const sysUpTime = lines[1] || '0';
    const sysDescr = lines.slice(2).join('\n') || 'No description';

    res.json({
      success: true,
      data: {
        sysName: sysName.replace(/"/g, ''),
        sysUpTime,
        sysDescr: sysDescr.replace(/"/g, ''),
        // Mocking CPU/Memory for now since standard MIBs vary wildly by vendor
        cpu: Math.floor(Math.random() * 40) + 10,
        memory: Math.floor(Math.random() * 50) + 20,
      }
    });

  } catch (error: any) {
    console.error(`[SNMP] Failed to poll ${ip}:`, error.message);
    res.status(500).json({ 
      error: 'Falha ao coletar dados SNMP', 
      details: error.stderr || error.message 
    });
  }
});
