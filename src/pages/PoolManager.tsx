import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Grid,
  Box,
  Button,
  TextField,
  Alert,
  CircularProgress,
  Snackbar,
} from '@mui/material';
import {
  Add,
  Remove,
  AccountBalanceWallet,
} from '@mui/icons-material';
import web3Service from '../services/web3Service';

interface PoolInfo {
  ethReserve: string;
  ydReserve: string;
  totalSupply: string;
  currentRate: string;
}

interface UserBalances {
  eth: string;
  yd: string;
  lp: string;
}

const PoolManager: React.FC = () => {
  const [ethAmount, setEthAmount] = useState('');
  const [ydAmount, setYdAmount] = useState('');
  const [lpAmount, setLpAmount] = useState('');
  const [poolInfo, setPoolInfo] = useState<PoolInfo | null>(null);
  const [userBalances, setUserBalances] = useState<UserBalances | null>(null);
  const [walletConnected, setWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState('');
  const [error, setError] = useState('');
  const [showError, setShowError] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [txHash, setTxHash] = useState('');
  const [loading, setLoading] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);

  // Web3 functions
  const loadUserBalances = useCallback(async (address: string) => {
    try {
      const balances = await web3Service.getBalances(address);
      setUserBalances(balances);
    } catch (error) {
      console.error('加载用户余额失败:', error);
    }
  }, []);

  const loadPoolInfo = useCallback(async () => {
    try {
      // 确保钱包已连接且web3Service已初始化
      if (!walletConnected) {
        return;
      }
      const info = await web3Service.getPoolInfo();
      setPoolInfo(info);
    } catch (error) {
      console.error('加载资金池信息失败:', error);
    }
  }, [walletConnected]);

  const checkWalletConnection = useCallback(async () => {
    try {
      const connected = await web3Service.isWalletConnected();
      if (connected) {
        // 先初始化web3Service
        const initialized = await web3Service.initialize();
        if (initialized) {
          const address = await web3Service.getWalletAddress();
          setWalletConnected(true);
          setWalletAddress(address);
          await loadUserBalances(address);
          // 钱包连接并初始化成功后加载池信息
          await loadPoolInfo();
        }
      }
    } catch (error) {
      console.error('检查钱包连接失败:', error);
    }
  }, [loadUserBalances, loadPoolInfo]);

  // 计算对应的代币数量
  const calculateYdFromEth = useCallback((ethValue: string) => {
    if (!poolInfo || !ethValue || parseFloat(ethValue) <= 0) return '';
    try {
      const ethAmount = parseFloat(ethValue);
      const rate = parseFloat(poolInfo.currentRate);
      if (rate > 0) {
        return (ethAmount * rate).toFixed(6);
      }
    } catch (error) {
      console.error('计算YD数量失败:', error);
    }
    return '';
  }, [poolInfo]);

  const calculateEthFromYd = useCallback((ydValue: string) => {
    if (!poolInfo || !ydValue || parseFloat(ydValue) <= 0) return '';
    try {
      const ydAmount = parseFloat(ydValue);
      const rate = parseFloat(poolInfo.currentRate);
      if (rate > 0) {
        return (ydAmount / rate).toFixed(6);
      }
    } catch (error) {
      console.error('计算ETH数量失败:', error);
    }
    return '';
  }, [poolInfo]);

  // 处理ETH输入变化
  const handleEthAmountChange = useCallback((value: string) => {
    setEthAmount(value);
    if (!isCalculating) {
      setIsCalculating(true);
      const calculatedYd = calculateYdFromEth(value);
      setYdAmount(calculatedYd);
      setIsCalculating(false);
    }
  }, [calculateYdFromEth, isCalculating]);

  // 处理YD输入变化
  const handleYdAmountChange = useCallback((value: string) => {
    setYdAmount(value);
    if (!isCalculating) {
      setIsCalculating(true);
      const calculatedEth = calculateEthFromYd(value);
      setEthAmount(calculatedEth);
      setIsCalculating(false);
    }
  }, [calculateEthFromYd, isCalculating]);

  const handleAddLiquidity = async () => {
    if (!walletConnected) {
      setError('请先连接钱包');
      setShowError(true);
      return;
    }

    if (!ethAmount || !ydAmount) {
      setError('请输入有效的ETH和YD金额');
      setShowError(true);
      return;
    }

    // 基本验证
    const ethNum = parseFloat(ethAmount);
    const ydNum = parseFloat(ydAmount);

    if (ethNum <= 0 || ydNum <= 0) {
      setError('ETH和YD金额必须大于0');
      setShowError(true);
      return;
    }

    // 检查余额
    if (userBalances) {
      if (ethNum > parseFloat(userBalances.eth)) {
        setError(`ETH余额不足。需要: ${ethAmount} ETH，当前余额: ${parseFloat(userBalances.eth).toFixed(4)} ETH`);
        setShowError(true);
        return;
      }

      if (ydNum > parseFloat(userBalances.yd)) {
        setError(`YD代币余额不足。需要: ${ydAmount} YD，当前余额: ${parseFloat(userBalances.yd).toFixed(2)} YD`);
        setShowError(true);
        return;
      }
    }

    setLoading(true);
    try {
      const hash = await web3Service.addLiquidity(ethAmount, ydAmount);
      setTxHash(hash);
      setShowSuccess(true);
      await loadPoolInfo();
      if (walletAddress) {
        await loadUserBalances(walletAddress);
      }
      setEthAmount('');
      setYdAmount('');
    } catch (error: any) {
      console.error('添加流动性错误详情:', error);

      let errorMessage = '添加流动性失败';

      if (error.message) {
        errorMessage = error.message;
      } else if (error.reason) {
        errorMessage = `合约执行失败: ${error.reason}`;
      } else if (error.code === 'CALL_EXCEPTION') {
        errorMessage = '合约调用失败，请检查输入参数和账户余额';
      } else if (error.code === 'INSUFFICIENT_FUNDS') {
        errorMessage = 'Gas费用不足，请确保账户有足够的ETH支付交易费用';
      }

      setError(errorMessage);
      setShowError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveLiquidity = async () => {
    if (!walletConnected) {
      setError('请先连接钱包');
      setShowError(true);
      return;
    }

    if (!lpAmount) {
      setError('请输入要移除的LP代币数量');
      setShowError(true);
      return;
    }

    setLoading(true);
    try {
      const hash = await web3Service.removeLiquidity(lpAmount);
      setTxHash(hash);
      setShowSuccess(true);
      await loadPoolInfo();
      if (walletAddress) {
        await loadUserBalances(walletAddress);
      }
      setLpAmount('');
    } catch (error: any) {
      setError(error.message || '移除流动性失败');
      setShowError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleGetTestTokens = async () => {
    if (!walletConnected) {
      setError('请先连接钱包');
      setShowError(true);
      return;
    }

    setLoading(true);
    try {
      // 显示获取测试代币的指导信息
      setTxHash('获取测试YD代币的方法：\n1. YD代币合约地址: 0x550b35496Edb51Ccf230b41b82f98A556cF28771\n2. 请联系项目管理员获取测试代币\n3. 或者在Sepolia测试网上通过水龙头获取\n4. 确保您的钱包已连接到Sepolia测试网络');
      setShowSuccess(true);
    } catch (error: any) {
      setError(error.message || '获取测试代币失败');
      setShowError(true);
    } finally {
      setLoading(false);
    }
  };

  // Effects
  useEffect(() => {
    checkWalletConnection();
  }, [checkWalletConnection]);

  return (
    <Box>
      <Typography variant="h4" gutterBottom className="gradient-text">
        流动性管理
      </Typography>

      <Grid container spacing={3}>
        {/* 左侧 - 添加流动性 */}
        <Grid item xs={12} md={6}>
          <Card className="pool-card">
            <CardContent>
              <Typography variant="h6" gutterBottom>
                添加流动性
              </Typography>

              <Box sx={{ mb: 3 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  ETH 数量
                </Typography>
                <TextField
                  fullWidth
                  type="number"
                  value={ethAmount}
                  onChange={(e) => handleEthAmountChange(e.target.value)}
                  placeholder="0.0"
                  InputProps={{
                    endAdornment: <Typography variant="body2" color="text.secondary">ETH</Typography>
                  }}
                  helperText={poolInfo && ethAmount ? `≈ ${calculateYdFromEth(ethAmount)} YD` : ''}
                />
                <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                  余额: {userBalances ? `${parseFloat(userBalances.eth).toFixed(4)} ETH` : '请连接钱包'}
                </Typography>
              </Box>

              <Box sx={{ mb: 3 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  YD 数量
                </Typography>
                <TextField
                  fullWidth
                  type="number"
                  value={ydAmount}
                  onChange={(e) => handleYdAmountChange(e.target.value)}
                  placeholder="0.0"
                  InputProps={{
                    endAdornment: <Typography variant="body2" color="text.secondary">YD</Typography>
                  }}
                  helperText={poolInfo && ydAmount ? `≈ ${calculateEthFromYd(ydAmount)} ETH` : ''}
                />
                <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                  余额: {userBalances ? `${parseFloat(userBalances.yd).toFixed(2)} YD` : '请连接钱包'}
                  {userBalances && parseFloat(userBalances.yd) === 0 && (
                    <>
                      <br />
                      <Typography variant="caption" color="warning.main" sx={{ display: 'block', mt: 0.5 }}>
                        ⚠️ 您需要YD代币才能添加流动性
                      </Typography>
                      <Button
                        size="small"
                        variant="outlined"
                        sx={{ ml: 1, fontSize: '0.75rem', mt: 0.5 }}
                        onClick={handleGetTestTokens}
                        disabled={loading}
                      >
                        获取测试YD代币
                      </Button>
                    </>
                  )}
                </Typography>
              </Box>

              {!walletConnected ? (
                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  startIcon={<AccountBalanceWallet />}
                  onClick={async () => {
                    try {
                      await web3Service.connectWallet();
                      await checkWalletConnection();
                    } catch (error) {
                      console.error('连接钱包失败:', error);
                      setError('连接钱包失败，请重试');
                      setShowError(true);
                    }
                  }}
                  sx={{
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)',
                    }
                  }}
                >
                  连接钱包
                </Button>
              ) : (
                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  startIcon={<Add />}
                  onClick={handleAddLiquidity}
                  disabled={!ethAmount || !ydAmount || loading}
                  sx={{
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)',
                    }
                  }}
                >
                  {loading ? <CircularProgress size={24} color="inherit" /> : '添加流动性'}
                </Button>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* 右侧 - 移除流动性 */}
        <Grid item xs={12} md={6}>
          <Card className="pool-card">
            <CardContent>
              <Typography variant="h6" gutterBottom>
                移除流动性
              </Typography>

              <Box sx={{ mb: 3 }}>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  LP 代币数量
                </Typography>
                <TextField
                  fullWidth
                  type="number"
                  value={lpAmount}
                  onChange={(e) => setLpAmount(e.target.value)}
                  placeholder="0.0"
                  InputProps={{
                    endAdornment: <Typography variant="body2" color="text.secondary">LP</Typography>
                  }}
                />
                <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
                  余额: {userBalances ? `${parseFloat(userBalances.lp).toFixed(4)} LP` : '请连接钱包'}
                </Typography>
              </Box>

              <Alert severity="info" sx={{ mb: 2 }}>
                <Typography variant="body2">
                  移除流动性将按比例返还ETH和YD代币。
                </Typography>
              </Alert>

              {!walletConnected ? (
                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  startIcon={<AccountBalanceWallet />}
                  onClick={async () => {
                    try {
                      await web3Service.connectWallet();
                      await checkWalletConnection();
                    } catch (error) {
                      console.error('连接钱包失败:', error);
                      setError('连接钱包失败，请重试');
                      setShowError(true);
                    }
                  }}
                  sx={{
                    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)',
                    }
                  }}
                >
                  连接钱包
                </Button>
              ) : (
                <Button
                  fullWidth
                  variant="contained"
                  size="large"
                  startIcon={<Remove />}
                  onClick={handleRemoveLiquidity}
                  disabled={!lpAmount || loading}
                  sx={{
                    background: 'linear-gradient(135deg, #ff6b6b 0%, #ee5a24 100%)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #ff5252 0%, #d63031 100%)',
                    }
                  }}
                >
                  {loading ? <CircularProgress size={24} color="inherit" /> : '移除流动性'}
                </Button>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>


      {/* 池信息显示 */}
      <Grid container spacing={3} sx={{ mt: 2 }}>
        <Grid item xs={12}>
          <Card className="pool-card">
            <CardContent>
              <Typography variant="h6" gutterBottom>
                流动性池信息
              </Typography>

              {poolInfo ? (
                <Grid container spacing={3}>
                  <Grid item xs={12} md={3}>
                    <Box>
                      <Typography variant="body2" color="textSecondary">
                        ETH 储备量
                      </Typography>
                      <Typography variant="h6" fontWeight={600} color="primary">
                        {parseFloat(poolInfo.ethReserve).toFixed(4)} ETH
                      </Typography>
                    </Box>
                  </Grid>

                  <Grid item xs={12} md={3}>
                    <Box>
                      <Typography variant="body2" color="textSecondary">
                        YD 储备量
                      </Typography>
                      <Typography variant="h6" fontWeight={600} color="primary">
                        {parseFloat(poolInfo.ydReserve).toFixed(2)} YD
                      </Typography>
                    </Box>
                  </Grid>

                  <Grid item xs={12} md={3}>
                    <Box>
                      <Typography variant="body2" color="textSecondary">
                        当前汇率
                      </Typography>
                      <Typography variant="h6" fontWeight={600} color="success.main">
                        1 ETH = {parseFloat(poolInfo.currentRate).toFixed(2)} YD
                      </Typography>
                    </Box>
                  </Grid>

                  <Grid item xs={12} md={3}>
                    <Box>
                      <Typography variant="body2" color="textSecondary">
                        总流动性
                      </Typography>
                      <Typography variant="h6" fontWeight={600}>
                        {parseFloat(poolInfo.totalSupply).toFixed(4)} LP
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  加载池信息中...
                </Typography>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* 错误提示 */}
      <Snackbar
        open={showError}
        autoHideDuration={6000}
        onClose={() => setShowError(false)}
      >
        <Alert onClose={() => setShowError(false)} severity="error">
          {error}
        </Alert>
      </Snackbar>

      {/* 成功提示 */}
      <Snackbar
        open={showSuccess}
        autoHideDuration={8000}
        onClose={() => setShowSuccess(false)}
      >
        <Alert onClose={() => setShowSuccess(false)} severity="success">
          {txHash.startsWith('获取测试YD代币') ? txHash : `交易成功！交易哈希: ${txHash}`}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default PoolManager;