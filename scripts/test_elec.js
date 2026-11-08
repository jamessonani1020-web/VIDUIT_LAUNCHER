const fs = require('fs');
const res = {
  version: process.versions.electron,
  type: typeof require('electron'),
  keys: Object.keys(require('electron'))
};
fs.writeFileSync('test_elec_out.json', JSON.stringify(res, null, 2));
process.exit(0);

