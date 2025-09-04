import React, { useState, useEffect, useCallback } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Grid,
  Box,
  Button,
  Avatar,
  Divider,
  Alert,
  CircularProgress,
} from '@mui/material';
import {
  AccountBalanceWallet,
  Refresh,
  ContentCopy,
} from '@mui/icons-material';
import web3Service from '../services/web3Service';

interface UserBalances {
  eth: string;
  yd: string;
  lp: string;
}

const Positions: React.FC = () => {
  const [userBalances, setUserBalances] = useState<UserBalances | null>(null);
  const [walletConnected, setWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // 加载用户余额
  const loadUserBalances = useCallback(async (address: string) => {
    try {
      setLoading(true);
      const balances = await web3Service.getBalances(address);
      setUserBalances(balances);
      setError('');
    } catch (error) {
      console.error('加载用户余额失败:', error);
      setError('加载余额失败，请重试');
    } finally {
      setLoading(false);
    }
  }, []);

  // 检查钱包连接状态
  const checkWalletConnection = useCallback(async () => {
    try {
      const connected = await web3Service.isWalletConnected();
      if (connected) {
        const initialized = await web3Service.initialize();
        if (initialized) {
          const address = await web3Service.getWalletAddress();
          setWalletConnected(true);
          setWalletAddress(address);
          await loadUserBalances(address);
        }
      }
    } catch (error) {
      console.error('检查钱包连接失败:', error);
    }
  }, [loadUserBalances]);

  // 连接钱包
  const connectWallet = async () => {
    try {
      setLoading(true);
      const address = await web3Service.connectWallet();
      setWalletAddress(address);
      setWalletConnected(true);
      await loadUserBalances(address);
    } catch (error: any) {
      console.error('连接钱包失败:', error);
      setError(error.message || '连接钱包失败');
    } finally {
      setLoading(false);
    }
  };

  // 刷新余额
  const refreshBalances = async () => {
    if (walletAddress) {
      await loadUserBalances(walletAddress);
    }
  };

  // 复制地址到剪贴板
  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(walletAddress);
      // 这里可以添加一个成功提示
    } catch (error) {
      console.error('复制地址失败:', error);
    }
  };

  useEffect(() => {
    checkWalletConnection();
  }, [checkWalletConnection]);

  return (
    <Box sx={{ flexGrow: 1 }}>
      {/* 页面标题 */}
      <Typography variant="h4" gutterBottom sx={{ mb: 3, fontWeight: 600 }}>
        我的信息
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
        </Alert>
      )}

      {!walletConnected ? (
        /* 未连接钱包状态 */
        <Card sx={{ textAlign: 'center', py: 6 }}>
          <CardContent>
            <Avatar
              sx={{
                width: 80,
                height: 80,
                mx: 'auto',
                mb: 3,
                bgcolor: 'primary.main',
              }}
            >
              <AccountBalanceWallet sx={{ fontSize: 40 }} />
            </Avatar>
            <Typography variant="h5" gutterBottom>
              连接钱包查看余额
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
              请连接您的MetaMask钱包以查看ETH、YD和LP代币余额
            </Typography>
            <Button
              variant="contained"
              size="large"
              startIcon={<AccountBalanceWallet />}
              onClick={connectWallet}
              disabled={loading}
              sx={{
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                '&:hover': {
                  background: 'linear-gradient(135deg, #5a6fd8 0%, #6a4190 100%)',
                },
                px: 4,
                py: 1.5,
              }}
            >
              {loading ? <CircularProgress size={24} color="inherit" /> : '连接钱包'}
            </Button>
          </CardContent>
        </Card>
      ) : (
        /* 已连接钱包状态 */
        <>
          {/* 钱包信息卡片 */}
          <Card sx={{ mb: 3 }}>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                <Typography variant="h6">
                  钱包地址
                </Typography>
                <Button
                  size="small"
                  startIcon={<Refresh />}
                  onClick={refreshBalances}
                  disabled={loading}
                >
                  刷新
                </Button>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Avatar sx={{ bgcolor: 'primary.main' }}>
                  <AccountBalanceWallet />
                </Avatar>
                <Box sx={{ flexGrow: 1 }}>
                  <Typography variant="body1" sx={{ fontFamily: 'monospace' }}>
                    {walletAddress}
                  </Typography>
                </Box>
                <Button
                  size="small"
                  startIcon={<ContentCopy />}
                  onClick={copyAddress}
                >
                  复制
                </Button>
              </Box>
            </CardContent>
          </Card>

          {/* 余额信息卡片 */}
          <Grid container spacing={3}>
            {/* ETH 余额 */}
            <Grid item xs={12} md={4}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ textAlign: 'center', py: 4 }}>
                  <Avatar
                    sx={{
                      width: 60,
                      height: 60,
                      mx: 'auto',
                      mb: 2,
                      bgcolor: '#627EEA',
                    }}
                  >
                    <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
                      ETH
                    </Typography>
                  </Avatar>
                  <Typography variant="h4" gutterBottom sx={{ fontWeight: 600 }}>
                    {loading ? (
                      <CircularProgress size={24} />
                    ) : (
                      userBalances ? parseFloat(userBalances.eth).toFixed(4) : '0.0000'
                    )}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    以太坊
                  </Typography>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="caption" color="text.secondary">
                    网络原生代币
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            {/* YD 余额 */}
            <Grid item xs={12} md={4}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ textAlign: 'center', py: 4 }}>
                  <Avatar
                    sx={{
                      width: 60,
                      height: 60,
                      mx: 'auto',
                      mb: 2,
                      bgcolor: '#FF6B6B',
                    }}
                  >
                    <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
                      YD
                    </Typography>
                  </Avatar>
                  <Typography variant="h4" gutterBottom sx={{ fontWeight: 600 }}>
                    {loading ? (
                      <CircularProgress size={24} />
                    ) : (
                      userBalances ? parseFloat(userBalances.yd).toFixed(2) : '0.00'
                    )}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    YD代币
                  </Typography>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="caption" color="text.secondary">
                    ERC20代币
                  </Typography>
                </CardContent>
              </Card>
            </Grid>

            {/* LP 余额 */}
            <Grid item xs={12} md={4}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ textAlign: 'center', py: 4 }}>
                  <Avatar
                    sx={{
                      width: 60,
                      height: 60,
                      mx: 'auto',
                      mb: 2,
                      bgcolor: '#4ECDC4',
                    }}
                  >
                    <Typography variant="h6" sx={{ color: 'white', fontWeight: 'bold' }}>
                      LP
                    </Typography>
                  </Avatar>
                  <Typography variant="h4" gutterBottom sx={{ fontWeight: 600 }}>
                    {loading ? (
                      <CircularProgress size={24} />
                    ) : (
                      userBalances ? parseFloat(userBalances.lp).toFixed(4) : '0.0000'
                    )}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    流动性代币
                  </Typography>
                  <Divider sx={{ my: 2 }} />
                  <Typography variant="caption" color="text.secondary">
                    ETH-YD-LP
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          </Grid>

          {/* 合约信息 */}
          <Card sx={{ mt: 3 }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>
                合约信息
              </Typography>
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" color="text.secondary">
                    YD Token 合约地址:
                  </Typography>
                  <Typography variant="body2" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
                    0x550b35496Edb51Ccf230b41b82f98A556cF28771
                  </Typography>
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Typography variant="body2" color="text.secondary">
                    ETH-YD Exchange 合约地址:
                  </Typography>
                  <Typography variant="body2" sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>
                    0x732C6178748D8c72AD65a0b6e581d267d453E1d1
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
          </Card>
        </>
      )}
    </Box>
  );
};

export default Positions;