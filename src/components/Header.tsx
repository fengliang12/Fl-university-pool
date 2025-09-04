import React, { useState, useEffect } from 'react';
import {
  AppBar,
  Toolbar,
  Typography,
  Button,
  Box,
  IconButton,
  Menu,
  MenuItem,
  Chip,
  Alert,
  Snackbar,
} from '@mui/material';
import {
  AccountBalanceWallet,
  Pool,
  ViewList,
  MoreVert,
} from '@mui/icons-material';
import { useNavigate, useLocation } from 'react-router-dom';
import web3Service from '../services/web3Service';

const Header: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [walletConnected, setWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState('');
  const [balances, setBalances] = useState({ eth: '0', yd: '0', lp: '0' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showError, setShowError] = useState(false);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  // 连接钱包
  const connectWallet = async () => {
    try {
      setLoading(true);
      setError('');

      const address = await web3Service.connectWallet();
      setWalletAddress(address);
      setWalletConnected(true);

      // 获取余额
      await updateBalances(address);
    } catch (error: any) {
      console.error('连接钱包失败:', error);
      setError(error.message || '连接钱包失败');
      setShowError(true);
    } finally {
      setLoading(false);
    }
  };

  // 更新余额
  const updateBalances = async (address: string) => {
    try {
      const balanceData = await web3Service.getBalances(address);
      setBalances(balanceData);
    } catch (error) {
      console.error('获取余额失败:', error);
    }
  };

  // 检查钱包连接状态
  useEffect(() => {
    const checkConnection = async () => {
      if (window.ethereum) {
        try {
          const accounts = await window.ethereum.request({ method: 'eth_accounts' });
          if (accounts.length > 0) {
            const initialized = await web3Service.initialize();
            if (initialized) {
              setWalletAddress(accounts[0]);
              setWalletConnected(true);
              await updateBalances(accounts[0]);
            }
          }
        } catch (error) {
          console.error('检查钱包连接失败:', error);
        }
      }
    };

    checkConnection();

    // 监听账户变化
    if (window.ethereum) {
      window.ethereum.on('accountsChanged', (accounts: string[]) => {
        if (accounts.length === 0) {
          setWalletConnected(false);
          setWalletAddress('');
          setBalances({ eth: '0', yd: '0', lp: '0' });
        } else {
          setWalletAddress(accounts[0]);
          updateBalances(accounts[0]);
        }
      });

      window.ethereum.on('chainChanged', () => {
        window.location.reload();
      });
    }

    return () => {
      if (window.ethereum) {
        window.ethereum.removeAllListeners('accountsChanged');
        window.ethereum.removeAllListeners('chainChanged');
      }
    };
  }, []);

  // 定期更新余额
  useEffect(() => {
    if (walletConnected && walletAddress) {
      const interval = setInterval(() => {
        updateBalances(walletAddress);
      }, 30000); // 每30秒更新一次

      return () => clearInterval(interval);
    }
  }, [walletConnected, walletAddress]);

  const disconnectWallet = () => {
    setWalletConnected(false);
    setWalletAddress('');
    handleMenuClose();
  };

  const formatAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <AppBar position="static" sx={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
      <Toolbar>
        <Pool sx={{ mr: 2 }} />
        <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 600 }}>
          FL University Pool
        </Typography>

        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Button
            color="inherit"
            startIcon={<Pool />}
            onClick={() => navigate('/')}
            sx={{
              backgroundColor: location.pathname === '/' ? 'rgba(255,255,255,0.2)' : 'transparent',
              '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' }
            }}
          >
            资金池
          </Button>

          <Button
            color="inherit"
            startIcon={<ViewList />}
            onClick={() => navigate('/positions')}
            sx={{
              backgroundColor: location.pathname === '/positions' ? 'rgba(255,255,255,0.2)' : 'transparent',
              '&:hover': { backgroundColor: 'rgba(255,255,255,0.1)' }
            }}
          >
            我的信息
          </Button>

          {walletConnected ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', mr: 1 }}>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                  ETH: {parseFloat(balances.eth).toFixed(4)}
                </Typography>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)' }}>
                  YD: {parseFloat(balances.yd).toFixed(2)}
                </Typography>
              </Box>
              <Chip
                icon={<AccountBalanceWallet />}
                label={formatAddress(walletAddress)}
                variant="outlined"
                sx={{
                  color: 'white',
                  borderColor: 'rgba(255,255,255,0.5)',
                  '& .MuiChip-icon': { color: 'white' }
                }}
              />
              <IconButton
                color="inherit"
                onClick={handleMenuOpen}
              >
                <MoreVert />
              </IconButton>
              <Menu
                anchorEl={anchorEl}
                open={Boolean(anchorEl)}
                onClose={handleMenuClose}
              >
                <MenuItem onClick={() => updateBalances(walletAddress)}>刷新余额</MenuItem>
                <MenuItem onClick={disconnectWallet}>
                  断开钱包
                </MenuItem>
              </Menu>
            </Box>
          ) : (
            <Button
              variant="outlined"
              startIcon={<AccountBalanceWallet />}
              onClick={connectWallet}
              disabled={loading}
              sx={{
                color: 'white',
                borderColor: 'rgba(255,255,255,0.5)',
                '&:hover': {
                  borderColor: 'white',
                  backgroundColor: 'rgba(255,255,255,0.1)'
                }
              }}
            >
              {loading ? '连接中...' : '连接钱包'}
            </Button>
          )}
        </Box>
      </Toolbar>

      <Snackbar
        open={showError}
        autoHideDuration={6000}
        onClose={() => setShowError(false)}
      >
        <Alert onClose={() => setShowError(false)} severity="error" sx={{ width: '100%' }}>
          {error}
        </Alert>
      </Snackbar>
    </AppBar>
  );
};

export default Header;