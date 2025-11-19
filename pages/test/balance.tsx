import React from 'react';
import Layout from '@/components/layout';
import MultiChainBalanceTest from '@/components/test/MultiChainBalanceTest';

/**
 * Test page for Multi-Chain Balance Hook
 * 
 * Access this page at: http://localhost:3000/test/balance
 */
export default function BalanceTestPage() {
  return (
    <Layout>
      <div className="container mx-auto py-8 px-4">
        <MultiChainBalanceTest />
      </div>
    </Layout>
  );
}

