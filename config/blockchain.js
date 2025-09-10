const Web3 = require('web3');
const fs = require('fs');
const path = require('path');

// Load ABI from compiled contract
const abi = JSON.parse(fs.readFileSync(path.join(__dirname, '../build/TouristRegistryABI.json'), 'utf-8'));

const web3 = new Web3('https://goerli.infura.io/v3/YOUR_INFURA_PROJECT_ID');
const CONTRACT_ADDRESS = 'YOUR_CONTRACT_ADDRESS';
const PRIVATE_KEY = 'YOUR_WALLET_PRIVATE_KEY';
const account = web3.eth.accounts.privateKeyToAccount(PRIVATE_KEY);

const contract = new web3.eth.Contract(abi, CONTRACT_ADDRESS);

module.exports = { web3, contract, account };
