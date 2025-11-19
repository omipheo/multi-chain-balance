import { useQuery } from '@tanstack/react-query';
import { Address } from 'wagmi';
import { createPublicClient, http, PublicClient, Chain } from 'viem';
import { bsc, bscTestnet, mainnet, polygon } from 'wagmi/chains';
import { GraphQLClient } from 'graphql-request';
import { babtABI } from '@/abis';
import { BABT_ADDRESSES } from '@/constants/addresses';
import { CHAIN_ID } from '@/constants/enum';

// GraphQL query for fetching badges (self-contained, no dependency on bridge.ts)
// Note: Only query fields that exist in the GraphQL schema
const badgeQuery = `
    query($address: String!) {   
        user(addr: $address) {
          address
          galxeBadges{
            chainId   
            image      
            galxeCampaign {
              cid           
              stringId      
              name           
              rarity         
              campaignType  
            }
            contractAddress  
            tokenId    
          }
        }
      }
    `;

// GraphQL client for badge API (self-contained)
const badgeGraphQLClient = new GraphQLClient('https://badge-api.p12.games/graphql');

// Badge types (self-contained, no dependency on constants)
interface GalxeCampaign {
    cid: string;
    stringId: string;
    name: string;
    rarity: string;
    campaignType: 'AMA' | 'Community';
}

interface GalxeBadge {
    chainId: number;
    image: string;
    galxeCampaign?: GalxeCampaign;
    contractAddress: Address;
    tokenId: number;
}

/**
 * Balance result for a single chain
 */
export type ChainBalanceResult = {
    chainId: number;
    chainName: string;
    balance: bigint;
    address: Address;
    error?: Error;
};

/**
 * Multi-chain balance result
 */
export type MultiChainBalanceResult = {
    results: ChainBalanceResult[];
    totalBalance: bigint;
    isLoading: boolean;
    isError: boolean;
    errors: Error[];
};

/**
 * Configuration for multi-chain balance checking
 */
export type MultiChainBalanceConfig = {
    address?: Address;
    chainIds?: number[]; // If not provided, checks all configured chains
    enabled?: boolean;
    retry?: number; // Number of retries for failed requests
    retryDelay?: number; // Delay between retries in ms
};

/**
 * Hook to check balances across multiple chains simultaneously
 * 
 * @example
 * ```tsx
 * const { data, isLoading, isError } = useMultiChainBalance({
 *   address: '0x...',
 *   chainIds: [56, 97], // BSC Mainnet and Testnet
 *   retry: 3,
 * });
 * ```
 */
/**
 * Get public client for a specific chain
 * Always creates a custom client with free public RPC endpoints (no API keys required)
 * This ensures we don't hit rate limits or authentication issues
 */
function getPublicClientForChain(chainId: number): PublicClient {
    // Always create our own client with free public RPC endpoints
    // Use free public RPC endpoints that don't require API keys
    let chain: Chain;
    let rpcUrl: string;

    switch (chainId) {
        case CHAIN_ID.BSC_MAINNET:
            // BSC Mainnet - use official Binance RPC (no API key required)
            // Multiple fallback endpoints in case one is down
            rpcUrl = 'https://bsc-dataseed1.binance.org/';
            chain = {
                ...bsc,
                rpcUrls: {
                    default: {
                        http: [
                            'https://bsc-dataseed1.binance.org/',
                            'https://bsc-dataseed2.binance.org/',
                            'https://bsc-dataseed3.binance.org/',
                            'https://bsc-dataseed4.binance.org/',
                        ]
                    },
                    public: {
                        http: [
                            'https://bsc-dataseed1.binance.org/',
                            'https://bsc-dataseed2.binance.org/',
                            'https://bsc-dataseed3.binance.org/',
                            'https://bsc-dataseed4.binance.org/',
                        ]
                    },
                },
            };
            break;
        case CHAIN_ID.BSC_TESTNET:
            // BSC Testnet - use official Binance Testnet RPC
            rpcUrl = 'https://data-seed-prebsc-1-s1.binance.org:8545/';
            chain = {
                ...bscTestnet,
                rpcUrls: {
                    default: {
                        http: [
                            'https://data-seed-prebsc-1-s1.binance.org:8545/',
                            'https://data-seed-prebsc-2-s1.binance.org:8545/',
                        ]
                    },
                    public: {
                        http: [
                            'https://data-seed-prebsc-1-s1.binance.org:8545/',
                            'https://data-seed-prebsc-2-s1.binance.org:8545/',
                        ]
                    },
                },
            };
            break;
        case CHAIN_ID.MAINNET:
            chain = mainnet;
            rpcUrl = chain.rpcUrls.public.http[0] || chain.rpcUrls.default.http[0];
            break;
        default:
            throw new Error(`Unsupported chain ID: ${chainId}`);
    }

    if (!rpcUrl) {
        throw new Error(`No RPC URL found for chain ${chainId}`);
    }

    // Create public client with our custom RPC URL
    return createPublicClient({
        chain,
        transport: http(rpcUrl),
    });
}

export function useMultiChainBalance({
    address,
    chainIds = [CHAIN_ID.BSC_MAINNET, CHAIN_ID.BSC_TESTNET],
    enabled = true,
    retry = 2,
    retryDelay = 1000,
}: MultiChainBalanceConfig = {}) {
    return useQuery(
        ['multiChainBalance', address, chainIds],
        async () => {
            if (!address) {
                throw new Error('Address is required');
            }

            // Create chain configurations
            const chainConfigs = chainIds.map((chainId) => ({
                chainId,
                chainName: getChainName(chainId),
                contractAddress: BABT_ADDRESSES[chainId],
            }));

            // Filter out chains without contract addresses
            const validChains = chainConfigs.filter((config) => config.contractAddress);

            if (validChains.length === 0) {
                throw new Error('No valid chains configured');
            }

            // Fetch balances in parallel for all chains
            const balancePromises = validChains.map(async (config) => {
                let lastError: Error | undefined;

                // Custom retry logic for each chain - handles dramatic RPC failures
                // This runs BEFORE React Query's retry, providing per-chain resilience
                for (let attempt = 0; attempt <= retry; attempt++) {
                    try {
                        // Create public client for this specific chain
                        const publicClient = getPublicClientForChain(config.chainId);

                        // Read balance from contract
                        const balance = await publicClient.readContract({
                            address: config.contractAddress as Address,
                            abi: babtABI,
                            functionName: 'balanceOf',
                            args: [address],
                        });

                        return {
                            chainId: config.chainId,
                            chainName: config.chainName,
                            balance: balance as bigint,
                            address,
                        } as ChainBalanceResult;
                    } catch (error) {
                        lastError = error as Error;

                        // Exponential backoff: wait longer with each retry attempt
                        // Attempt 0: immediate, Attempt 1: 1s, Attempt 2: 2s, etc.
                        if (attempt < retry) {
                            const delay = retryDelay * (attempt + 1);
                            await new Promise((resolve) => setTimeout(resolve, delay));
                        }
                    }
                }

                // If all retries failed, return error result
                return {
                    chainId: config.chainId,
                    chainName: config.chainName,
                    balance: BigInt(0),
                    address,
                    error: lastError,
                } as ChainBalanceResult;
            });

            // Wait for all balance checks to complete (parallel execution)
            const results = await Promise.all(balancePromises);

            // Calculate total balance across all chains
            const totalBalance = results.reduce(
                (sum, result) => sum + (result.error ? BigInt(0) : result.balance),
                BigInt(0)
            );

            // Collect errors
            const errors = results.filter((r) => r.error).map((r) => r.error!);

            return {
                results,
                totalBalance,
                isLoading: false,
                isError: errors.length > 0,
                errors,
            } as MultiChainBalanceResult;
        },
        {
            enabled: enabled && !!address && chainIds.length > 0,
            // Caching configuration - prevents asking blockchain the same question 500 times
            staleTime: 30000, // Data is fresh for 30 seconds (won't refetch)
            cacheTime: 300000, // Keep in cache for 5 minutes (300,000ms)
            refetchOnWindowFocus: false, // Don't refetch when user switches tabs
            refetchOnMount: true, // Refetch when component mounts (but respects staleTime)
            // Retry configuration - handles dramatic RPC failures
            retry: 2, // React Query will retry failed queries 2 more times (3 total attempts)
            retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // Exponential backoff: 1s, 2s, 4s (max 30s)
        }
    );
}

/**
 * Get human-readable chain name
 */
function getChainName(chainId: number): string {
    switch (chainId) {
        case CHAIN_ID.BSC_MAINNET:
            return 'BSC Mainnet';
        case CHAIN_ID.BSC_TESTNET:
            return 'BSC Testnet';
        case CHAIN_ID.MAINNET:
            return 'Ethereum Mainnet';
        default:
            return `Chain ${chainId}`;
    }
}

/**
 * Hook specifically for BABT balances on BSC Mainnet and Testnet
 * This is a convenience wrapper around useMultiChainBalance
 */
export function useBABTMultiChainBalance(address?: Address) {
    return useMultiChainBalance({
        address,
        chainIds: [CHAIN_ID.BSC_MAINNET, CHAIN_ID.BSC_TESTNET],
        enabled: !!address,
    });
}

/**
 * Badge count result for a single chain
 */
export type ChainBadgeCountResult = {
    chainId: number;
    chainName: string;
    badgeCount: number;
    badges: GalxeBadge[];
};

/**
 * Combined badge count result from multiple chains
 */
export type CombinedBadgeCountResult = {
    results: ChainBadgeCountResult[];
    totalBadgeCount: number;
    polygonCount: number;
    bscCount: number;
    isLoading: boolean;
    isError: boolean;
    error?: Error;
};

/**
 * Hook to get combined badge count from Polygon and BSC
 * Uses the GraphQL API to fetch badges and filters by chain
 * 
 * @example
 * ```tsx
 * const { data, isLoading } = useCombinedBadgeCount(address);
 * // data.totalBadgeCount - total badges across Polygon and BSC
 * // data.polygonCount - badges on Polygon
 * // data.bscCount - badges on BSC
 * ```
 */
export function useCombinedBadgeCount(address?: Address) {
    // Fetch badges directly using GraphQL (self-contained, no dependency on bridge.ts)
    const { data: badgeData, isLoading: badgeLoading, isError: badgeError } = useQuery(
        ['fetch_badge_nft', address],
        async () => {
            if (!address) return null;
            const variables = { address: address };
            const data = await badgeGraphQLClient.request(badgeQuery, variables);
            return data;
        },
        {
            enabled: !!address,
            staleTime: 30000,
            cacheTime: 300000,
        }
    );

    return useQuery(
        ['combinedBadgeCount', address],
        () => {
            if (!address || !badgeData) {
                return {
                    results: [],
                    totalBadgeCount: 0,
                    polygonCount: 0,
                    bscCount: 0,
                    isLoading: false,
                    isError: false,
                } as CombinedBadgeCountResult;
            }

            // Extract badges from GraphQL response
            // badgeData structure: { user: { galxeBadges: GalxeBadge[] } }
            const badgeResponse = badgeData as { user?: { galxeBadges?: GalxeBadge[] } };
            const allBadges: GalxeBadge[] = badgeResponse?.user?.galxeBadges || [];

            // Filter badges by chain (Polygon = 137, BSC = 56)
            const polygonBadges = allBadges.filter(
                (badge) => badge.chainId === polygon.id
            );
            const bscBadges = allBadges.filter(
                (badge) => badge.chainId === CHAIN_ID.BSC_MAINNET
            );

            // Count unique badges (by contractAddress + tokenId)
            const countUniqueBadges = (badges: GalxeBadge[]): number => {
                const seen = new Set<string>();

                badges.forEach((badge) => {
                    // Create unique key from contract address and token ID
                    const key = `${badge.contractAddress}-${badge.tokenId}`;
                    seen.add(key);
                });

                return seen.size;
            };

            const polygonCount = countUniqueBadges(polygonBadges);
            const bscCount = countUniqueBadges(bscBadges);
            const totalBadgeCount = polygonCount + bscCount;

            return {
                results: [
                    {
                        chainId: polygon.id,
                        chainName: 'Polygon',
                        badgeCount: polygonCount,
                        badges: polygonBadges,
                    },
                    {
                        chainId: CHAIN_ID.BSC_MAINNET,
                        chainName: 'BSC Mainnet',
                        badgeCount: bscCount,
                        badges: bscBadges,
                    },
                ],
                totalBadgeCount,
                polygonCount,
                bscCount,
                isLoading: false,
                isError: false,
            } as CombinedBadgeCountResult;
        },
        {
            enabled: !!address && !badgeLoading && !!badgeData,
            // Caching configuration - prevents asking the same question 500 times
            staleTime: 30000, // Data is fresh for 30 seconds (won't refetch)
            cacheTime: 300000, // Keep in cache for 5 minutes (300,000ms)
            refetchOnWindowFocus: false, // Don't refetch when user switches tabs
            refetchOnMount: true, // Refetch when component mounts (but respects staleTime)
            // Retry configuration - handles API failures
            retry: 2, // React Query will retry failed queries 2 more times (3 total attempts)
            retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000), // Exponential backoff: 1s, 2s, 4s (max 30s)
        }
    );
}

