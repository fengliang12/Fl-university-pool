import { ethers } from "ethers";

// 合约地址和ABI
export const CONTRACTS = {
  ETHYDExchange: "0x732C6178748D8c72AD65a0b6e581d267d453E1d1",
  YDToken: "0x550b35496Edb51Ccf230b41b82f98A556cF28771",
};

// 本地Hardhat网络配置
export const HARDHAT_CONFIG = {
  chainId: "0x7a69", // 31337 in hex
  chainName: "Hardhat Local Network",
  nativeCurrency: {
    name: "ETH",
    symbol: "ETH",
    decimals: 18,
  },
  rpcUrls: ["http://127.0.0.1:8545"],
  blockExplorerUrls: [],
};

// Sepolia网络配置
export const SEPOLIA_CONFIG = {
  chainId: "0xaa36a7", // 11155111 in hex
  chainName: "Sepolia Test Network",
  nativeCurrency: {
    name: "ETH",
    symbol: "ETH",
    decimals: 18,
  },
  rpcUrls: ["https://sepolia.infura.io/v3/"],
  blockExplorerUrls: ["https://sepolia.etherscan.io/"],
};

// ETHYDExchange合约ABI
export const ETHYD_EXCHANGE_ABI = [
  // 流动性管理
  "function addLiquidity(uint256 ydAmount) external payable returns (uint256 liquidity)",
  "function removeLiquidity(uint256 liquidity) external returns (uint256 ethAmount, uint256 ydAmount)",

  // 价格查询
  "function getCurrentRate() external view returns (uint256 rate)",
  "function getReserves() external view returns (uint256 ethRes, uint256 ydRes, uint256 totalLiq)",

  // LP代币相关
  "function balanceOf(address account) external view returns (uint256)",
  "function totalSupply() external view returns (uint256)",

  // 事件
  "event LiquidityAdded(address indexed provider, uint256 ethAmount, uint256 ydAmount, uint256 liquidity)",
  "event LiquidityRemoved(address indexed provider, uint256 ethAmount, uint256 ydAmount, uint256 liquidity)",
];

// YD代币ABI
export const YD_TOKEN_ABI = [
  "function balanceOf(address account) external view returns (uint256)",
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function allowance(address owner, address spender) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
  "function symbol() external view returns (string)",
  "function name() external view returns (string)",
];

class Web3Service {
  private provider: ethers.BrowserProvider | null = null;
  private signer: ethers.JsonRpcSigner | null = null;
  private exchangeContract: ethers.Contract | null = null;
  private ydTokenContract: ethers.Contract | null = null;

  // 初始化Web3连接
  async initialize(): Promise<boolean> {
    try {
      if (!window.ethereum) {
        throw new Error("请安装MetaMask钱包");
      }

      this.provider = new ethers.BrowserProvider(window.ethereum);

      // 检查网络
      const network = await this.provider.getNetwork();
      console.log("初始化时检测到的网络:", network.chainId.toString());

      if (network.chainId !== BigInt(11155111)) {
        // Sepolia chainId
        console.log("当前网络不是 Sepolia，尝试切换到 Sepolia...");
        await this.switchToSepolia();
        // 重新获取 provider 和 signer
        this.provider = new ethers.BrowserProvider(window.ethereum);
      }

      this.signer = await this.provider.getSigner();

      // 初始化合约实例
      this.exchangeContract = new ethers.Contract(
        CONTRACTS.ETHYDExchange,
        ETHYD_EXCHANGE_ABI,
        this.signer
      );

      this.ydTokenContract = new ethers.Contract(
        CONTRACTS.YDToken,
        YD_TOKEN_ABI,
        this.signer
      );

      console.log("Web3初始化成功，合约地址:");
      console.log("ETHYDExchange:", CONTRACTS.ETHYDExchange);
      console.log("YDToken:", CONTRACTS.YDToken);

      return true;
    } catch (error) {
      console.error("Web3初始化失败:", error);
      return false;
    }
  }

  // 切换到本地Hardhat网络
  async switchToHardhat(): Promise<void> {
    try {
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: HARDHAT_CONFIG.chainId }],
      });
    } catch (switchError: any) {
      // 如果网络不存在，添加网络
      if (switchError.code === 4902) {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [HARDHAT_CONFIG],
        });
      } else {
        throw switchError;
      }
    }
  }

  // 切换到Sepolia网络
  async switchToSepolia(): Promise<void> {
    try {
      console.log("尝试切换到 Sepolia 网络...");
      await window.ethereum.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: SEPOLIA_CONFIG.chainId }],
      });
      console.log("成功切换到 Sepolia 网络");
    } catch (switchError: any) {
      console.log("切换网络失败，错误代码:", switchError.code);
      // 如果网络不存在，尝试添加网络
      if (switchError.code === 4902) {
        console.log("Sepolia 网络不存在，尝试添加...");
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [SEPOLIA_CONFIG],
        });
        console.log("成功添加 Sepolia 网络");
      } else {
        console.error("切换网络失败:", switchError);
        throw switchError;
      }
    }
  }

  // 连接钱包
  async connectWallet(): Promise<string> {
    try {
      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });

      if (accounts.length === 0) {
        throw new Error("未找到钱包账户");
      }

      await this.initialize();
      return accounts[0];
    } catch (error) {
      console.error("连接钱包失败:", error);
      throw error;
    }
  }

  // 检查钱包是否已连接
  async isWalletConnected(): Promise<boolean> {
    try {
      if (!window.ethereum) {
        return false;
      }

      const accounts = await window.ethereum.request({
        method: "eth_accounts",
      });
      return accounts.length > 0;
    } catch (error) {
      console.error("检查钱包连接失败:", error);
      return false;
    }
  }

  // 获取钱包地址
  async getWalletAddress(): Promise<string> {
    try {
      if (!window.ethereum) {
        throw new Error("未安装MetaMask");
      }

      const accounts = await window.ethereum.request({
        method: "eth_accounts",
      });
      if (accounts.length === 0) {
        throw new Error("钱包未连接");
      }

      return accounts[0];
    } catch (error) {
      console.error("获取钱包地址失败:", error);
      throw error;
    }
  }

  // 获取账户余额
  async getBalances(
    address: string
  ): Promise<{ eth: string; yd: string; lp: string }> {
    try {
      if (!this.provider || !this.ydTokenContract || !this.exchangeContract) {
        throw new Error("Web3未初始化");
      }

      // 检查当前网络
      const network = await this.provider.getNetwork();
      console.log("当前网络:", network.chainId.toString());

      if (network.chainId !== BigInt(11155111)) {
        console.warn("当前网络不是 Sepolia，尝试切换网络...");
        await this.switchToSepolia();
      }

      const [ethBalance, ydBalance, lpBalance] = await Promise.all([
        this.provider.getBalance(address),
        this.ydTokenContract.balanceOf(address),
        this.exchangeContract.balanceOf(address),
      ]);

      return {
        eth: ethers.formatEther(ethBalance),
        yd: ethers.formatEther(ydBalance),
        lp: ethers.formatEther(lpBalance),
      };
    } catch (error: any) {
      console.error("获取余额失败:", error);

      // 如果是合约调用失败，可能是网络问题
      if (
        error.message &&
        error.message.includes("could not decode result data")
      ) {
        console.error("合约调用失败，可能的原因:");
        console.error("1. 当前网络不是 Sepolia 测试网络");
        console.error("2. 合约地址在当前网络上不存在");
        console.error("3. MetaMask 连接的网络与预期不符");

        // 尝试重新初始化
        const reinitSuccess = await this.initialize();
        if (!reinitSuccess) {
          throw new Error("Web3重新初始化失败，请检查网络连接");
        }
      }

      throw error;
    }
  }

  // 获取流动性池信息
  async getPoolInfo(): Promise<{
    ethReserve: string;
    ydReserve: string;
    totalSupply: string;
    currentRate: string;
  }> {
    try {
      if (!this.exchangeContract) {
        throw new Error("合约未初始化");
      }

      const [reserves, currentRate] = await Promise.all([
        this.exchangeContract.getReserves(),
        this.exchangeContract.getCurrentRate(),
      ]);

      return {
        ethReserve: ethers.formatEther(reserves.ethRes),
        ydReserve: ethers.formatEther(reserves.ydRes),
        totalSupply: ethers.formatEther(reserves.totalLiq),
        currentRate: ethers.formatEther(currentRate),
      };
    } catch (error) {
      console.error("获取池信息失败:", error);
      throw error;
    }
  }

  // 添加流动性
  async addLiquidity(ethAmount: string, ydAmount: string): Promise<string> {
    try {
      if (!this.exchangeContract || !this.ydTokenContract) {
        throw new Error("合约未初始化");
      }

      const ethWei = ethers.parseEther(ethAmount);
      const ydWei = ethers.parseEther(ydAmount);
      const userAddress = await this.getWalletAddress();

      console.log("=== 添加流动性调试信息 ===");
      console.log("ETH金额:", ethAmount, "ETH (", ethWei.toString(), "wei)");
      console.log("YD金额:", ydAmount, "YD (", ydWei.toString(), "wei)");
      console.log("用户地址:", userAddress);
      console.log("Exchange合约地址:", CONTRACTS.ETHYDExchange);
      console.log("YD代币合约地址:", CONTRACTS.YDToken);

      // 检查用户ETH余额（仅用于日志显示）
      const ethBalance = await this.provider!.getBalance(userAddress);
      console.log("用户ETH余额:", ethers.formatEther(ethBalance), "ETH");
      console.log("注意：如果余额不足，交易可能会失败");

      // 检查用户YD代币余额
      const ydBalance = await this.ydTokenContract.balanceOf(userAddress);
      console.log("用户YD余额:", ethers.formatEther(ydBalance), "YD");

      if (ydBalance < ydWei) {
        throw new Error(
          `YD代币余额不足。需要: ${ydAmount} YD，当前余额: ${ethers.formatEther(
            ydBalance
          )} YD`
        );
      }

      // 检查当前授权额度
      const currentAllowance = await this.ydTokenContract.allowance(
        userAddress,
        CONTRACTS.ETHYDExchange
      );
      console.log("当前授权额度:", ethers.formatEther(currentAllowance), "YD");

      // 如果授权不足，先进行授权
      if (currentAllowance < ydWei) {
        console.log("授权不足，正在进行授权...");
        const approveTx = await this.ydTokenContract.approve(
          CONTRACTS.ETHYDExchange,
          ydWei
        );
        console.log("授权交易哈希:", approveTx.hash);
        await approveTx.wait();
        console.log("授权完成");
      } else {
        console.log("授权充足，无需重新授权");
      }

      // 获取池子信息
      const poolInfo = await this.getPoolInfo();
      console.log("池子信息:", poolInfo);

      // 检查首次添加流动性的最小要求
      if (poolInfo.totalSupply === "0.0") {
        const ethWeiNum = Number(ethWei);
        const ydWeiNum = Number(ydWei);
        const expectedLiquidity = Math.sqrt(ethWeiNum * ydWeiNum) - 1; // MINIMUM_LIQUIDITY = 1

        console.log("首次添加流动性检查:");
        console.log("ETH Wei:", ethWeiNum);
        console.log("YD Wei:", ydWeiNum);
        console.log("预期流动性:", expectedLiquidity);

        if (expectedLiquidity <= 0) {
          // 计算建议的最小金额
          const minProduct = 10000; // 确保 sqrt(ethWei * ydWei) > 100
          const suggestedEthWei = Math.sqrt(minProduct);
          const suggestedYdWei = Math.sqrt(minProduct);
          const suggestedEth = ethers.formatEther(suggestedEthWei.toString());
          const suggestedYd = ethers.formatEther(suggestedYdWei.toString());

          throw new Error(
            `首次添加流动性金额太小。当前计算的流动性: ${expectedLiquidity}\n` +
              `建议最小金额: ${suggestedEth} ETH 和 ${suggestedYd} YD\n` +
              `或者保持当前比例但将总金额增加10倍以上。`
          );
        }
      }

      // 尝试估算gas费用
      console.log("正在估算gas费用...");
      try {
        const gasEstimate =
          await this.exchangeContract.addLiquidity.estimateGas(ydWei, {
            value: ethWei,
          });
        console.log("预估gas:", gasEstimate.toString());
      } catch (gasError: any) {
        console.error("Gas估算失败:", gasError);
        console.log("忽略gas估算错误，继续尝试交易...");

        // 如果是合约逻辑错误，仍然抛出
        if (gasError?.data?.includes("0xec442f05")) {
          throw new Error("首次添加流动性金额不足。请增加ETH和YD的数量。");
        }

        // 对于其他错误（包括余额不足），继续执行交易
        console.log("将尝试发送交易，可能会因余额不足而失败");
      }

      // 添加流动性
      console.log("正在发送添加流动性交易...");
      const tx = await this.exchangeContract.addLiquidity(ydWei, {
        value: ethWei,
      });
      console.log("交易已发送，哈希:", tx.hash);

      const receipt = await tx.wait();
      console.log("交易确认，区块号:", receipt.blockNumber);

      return receipt.hash;
    } catch (error) {
      console.error("添加流动性失败:", error);
      throw error;
    }
  }

  // 移除流动性
  async removeLiquidity(lpAmount: string): Promise<string> {
    try {
      if (!this.exchangeContract) {
        throw new Error("合约未初始化");
      }

      const lpWei = ethers.parseEther(lpAmount);
      const tx = await this.exchangeContract.removeLiquidity(lpWei);
      const receipt = await tx.wait();

      return receipt.hash;
    } catch (error) {
      console.error("移除流动性失败:", error);
      throw error;
    }
  }

  // 获取测试YD代币（从空投钱包转账）
  async getTestYDTokens(amount: string = "1000"): Promise<string> {
    try {
      if (!this.ydTokenContract) {
        throw new Error("YD代币合约未初始化");
      }

      const amountWei = ethers.parseEther(amount);

      // 空投钱包地址（从合约部署信息获取）
      const airdropWallet = "0x742d35Cc6634C0532925a3b8D4C9db96C4b5Da5A"; // 这个地址需要根据实际部署情况调整

      // 检查空投钱包余额
      const airdropBalance = await this.ydTokenContract.balanceOf(
        airdropWallet
      );
      if (airdropBalance < amountWei) {
        throw new Error(`空投钱包YD代币余额不足`);
      }

      // 这里需要空投钱包的私钥来签名交易
      // 在实际应用中，这应该通过后端API来处理
      // 现在我们先提示用户手动获取代币
      throw new Error(`请联系管理员获取测试YD代币，或者检查您的YD代币余额`);
    } catch (error) {
      console.error("获取测试YD代币失败:", error);
      throw error;
    }
  }
}

export const web3Service = new Web3Service();
export default web3Service;
