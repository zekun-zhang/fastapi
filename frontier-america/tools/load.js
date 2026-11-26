// Loads the browser scripts into one shared global scope for Node tools.
const fs = require("fs"), path = require("path"), vm = require("vm");
module.exports = function load(files) {
  const ctx = { console, Math, Date, JSON };
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8"), ctx, { filename: f });
  return vm.runInContext("FA", ctx);
};
