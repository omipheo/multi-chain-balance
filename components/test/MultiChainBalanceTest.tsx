import React from 'react';
import { useAccount } from 'wagmi';
import { useBABTMultiChainBalance, useMultiChainBalance, useCombinedBadgeCount } from '@/hooks/useMultiChainBalance';
import { useIsMounted } from '@/hooks/useIsMounted';
import { CHAIN_ID } from '@/constants/enum';

/**
 * Test component for Multi-Chain Balance Hook
 * 
 * This component demonstrates how to use the useMultiChainBalance hook
 * to check balances across multiple chains simultaneously.
 */
export default function MultiChainBalanceTest() {
    const { address, isConnected } = useAccount();
    const isMounted = useIsMounted();

    // Test the convenience hook (BABT on BSC Mainnet & Testnet)
    const {
        data: babtData,
        isLoading: babtLoading,
        isError: babtError,
        refetch: refetchBABT,
    } = useBABTMultiChainBalance(address);

    // Test the full hook with custom configuration
    const {
        data: customData,
        isLoading: customLoading,
        isError: customError,
        refetch: refetchCustom,
    } = useMultiChainBalance({
        address,
        chainIds: [CHAIN_ID.BSC_MAINNET, CHAIN_ID.BSC_TESTNET],
        retry: 2,
        retryDelay: 1000,
    });

    // Test combined badge count from Polygon and BSC
    const {
        data: badgeCountData,
        isLoading: badgeCountLoading,
        isError: badgeCountError,
        refetch: refetchBadgeCount,
    } = useCombinedBadgeCount(address);

    // Prevent hydration mismatch by not rendering wallet-dependent content during SSR
    if (!isMounted) {
        return (
            <div className="rounded-lg border border-gray-600 bg-gray-800/50 p-6 backdrop-blur-sm">
                <h2 className="mb-4 text-2xl font-bold text-white">Multi-Chain Balance Test</h2>
                <div className="text-gray-400">Loading...</div>
            </div>
        );
    }

    if (!isConnected) {
        return (
            <div className="rounded-lg border border-gray-600 bg-gray-800/50 p-6 backdrop-blur-sm">
                <h2 className="mb-4 text-2xl font-bold text-white">Multi-Chain Balance Test</h2>
                <p className="text-gray-400">Please connect your wallet to test the multi-chain balance hook.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6 rounded-lg border border-gray-600 bg-gray-800/50 p-6 backdrop-blur-sm">
            <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold text-white">Multi-Chain Balance Test</h2>
                <div className="text-sm text-gray-400">Address: {address}</div>
            </div>

            {/* Test 1: Convenience Hook (useBABTMultiChainBalance) */}
            <div className="rounded-lg border border-gray-700 bg-gray-900/50 p-4">
                <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-white">Test 1: Convenience Hook</h3>
                    <button
                        onClick={() => refetchBABT()}
                        className="rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700"
                    >
                        Refetch
                    </button>
                </div>
                <p className="mb-2 text-sm text-gray-400">Using: useBABTMultiChainBalance()</p>

                {babtLoading && <div className="text-yellow-400">Loading balances...</div>}
                {babtError && <div className="text-red-400">Error loading balances</div>}

                {babtData && (
                    <div className="space-y-2">
                        <div className="rounded bg-gray-800/50 p-3">
                            <div className="text-sm font-semibold text-green-400">
                                Total Balance: {babtData.totalBalance.toString()}
                            </div>
                        </div>

                        <div className="space-y-2">
                            {babtData.results.map((result) => (
                                <div
                                    key={result.chainId}
                                    className={`rounded p-3 ${result.error ? 'bg-red-900/30 border border-red-700' : 'bg-gray-800/30 border border-gray-700'
                                        }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <div className="font-semibold text-white">{result.chainName}</div>
                                            <div className="text-sm text-gray-400">Chain ID: {result.chainId}</div>
                                        </div>
                                        <div className="text-right">
                                            {result.error ? (
                                                <div className="text-red-400">
                                                    <div className="text-xs">Error</div>
                                                    <div className="text-xs">{result.error.message}</div>
                                                </div>
                                            ) : (
                                                <div className="text-green-400">
                                                    <div className="text-lg font-bold">{result.balance.toString()}</div>
                                                    <div className="text-xs">BABT</div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {babtData.errors.length > 0 && (
                            <div className="mt-2 rounded bg-red-900/30 p-2">
                                <div className="text-sm font-semibold text-red-400">Errors:</div>
                                {babtData.errors.map((error, index) => (
                                    <div key={index} className="text-xs text-red-300">
                                        {error.message}
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Test 2: Full Hook with Custom Config */}
            <div className="rounded-lg border border-gray-700 bg-gray-900/50 p-4">
                <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-white">Test 2: Full Hook (Custom Config)</h3>
                    <button
                        onClick={() => refetchCustom()}
                        className="rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700"
                    >
                        Refetch
                    </button>
                </div>
                <p className="mb-2 text-sm text-gray-400">
                    Using: useMultiChainBalance() with custom retry settings
                </p>

                {customLoading && <div className="text-yellow-400">Loading balances...</div>}
                {customError && <div className="text-red-400">Error loading balances</div>}

                {customData && (
                    <div className="space-y-2">
                        <div className="rounded bg-gray-800/50 p-3">
                            <div className="text-sm font-semibold text-green-400">
                                Total Balance: {customData.totalBalance.toString()}
                            </div>
                        </div>

                        <div className="space-y-2">
                            {customData.results.map((result) => (
                                <div
                                    key={result.chainId}
                                    className={`rounded p-3 ${result.error ? 'bg-red-900/30 border border-red-700' : 'bg-gray-800/30 border border-gray-700'
                                        }`}
                                >
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <div className="font-semibold text-white">{result.chainName}</div>
                                            <div className="text-sm text-gray-400">Chain ID: {result.chainId}</div>
                                        </div>
                                        <div className="text-right">
                                            {result.error ? (
                                                <div className="text-red-400">
                                                    <div className="text-xs">Error</div>
                                                    <div className="text-xs">{result.error.message}</div>
                                                </div>
                                            ) : (
                                                <div className="text-green-400">
                                                    <div className="text-lg font-bold">{result.balance.toString()}</div>
                                                    <div className="text-xs">BABT</div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Test 3: Combined Badge Count from Polygon and BSC */}
            <div className="rounded-lg border border-gray-700 bg-gray-900/50 p-4">
                <div className="mb-3 flex items-center justify-between">
                    <h3 className="text-lg font-semibold text-white">Test 3: Combined Badge Count</h3>
                    <button
                        onClick={() => refetchBadgeCount()}
                        className="rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700"
                    >
                        Refetch
                    </button>
                </div>
                <p className="mb-2 text-sm text-gray-400">
                    Using: useCombinedBadgeCount() - Shows combined badge count from Polygon and BSC
                </p>

                {badgeCountLoading && <div className="text-yellow-400">Loading badge count...</div>}
                {badgeCountError && <div className="text-red-400">Error loading badge count</div>}

                {badgeCountData && (
                    <div className="space-y-2">
                        <div className="rounded bg-gray-800/50 p-3">
                            <div className="text-sm font-semibold text-green-400">
                                🎖️ Total Badge Count: {badgeCountData.totalBadgeCount}
                            </div>
                            <div className="mt-1 text-xs text-gray-400">
                                The more the merrier! 🎉
                            </div>
                        </div>

                        <div className="space-y-2">
                            {badgeCountData.results.map((result) => (
                                <div
                                    key={result.chainId}
                                    className="rounded bg-gray-800/30 border border-gray-700 p-3"
                                >
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <div className="font-semibold text-white">{result.chainName}</div>
                                            <div className="text-sm text-gray-400">Chain ID: {result.chainId}</div>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-green-400">
                                                <div className="text-lg font-bold">{result.badgeCount}</div>
                                                <div className="text-xs">Badges</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="mt-2 rounded bg-blue-900/30 p-2">
                            <div className="text-xs text-blue-300">
                                <div><strong>Polygon:</strong> {badgeCountData.polygonCount} badges</div>
                                <div><strong>BSC:</strong> {badgeCountData.bscCount} badges</div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Debug Info */}
            <div className="rounded-lg border border-gray-700 bg-gray-900/50 p-4">
                <h3 className="mb-2 text-lg font-semibold text-white">Debug Info</h3>
                <div className="space-y-1 text-xs text-gray-400">
                    <div>Query Key: ['multiChainBalance', {address}, [56, 97]]</div>
                    <div>Cache Time: 5 minutes</div>
                    <div>Stale Time: 30 seconds</div>
                    <div>Retry: 2 attempts</div>
                </div>
            </div>
        </div>
    );
}

