import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../Contexts/AuthContext';
import { getCredentials } from '../firebase/firestore';
import { getUserContentHistory } from '../firebase/content';
import { 
  ArrowLeft, 
  TrendingUp, 
  Eye, 
  Heart, 
  MessageCircle, 
  Share2, 
  MousePointer, 
  Users,
  BarChart3,
  PieChart,
  Activity,
  Calendar,
  Filter,
  Download,
  RefreshCw
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  AreaChart, 
  Area, 
  BarChart, 
  Bar, 
  PieChart as RechartsPieChart, 
  Cell, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer 
} from 'recharts';
import { fetchFacebookInsights, fetchInstagramInsights, fetchLinkedInInsights, fetchFacebookAdsInsights } from '../api/analytics';

interface Post {
  id: string;
  platform: string;
  postId: string;
  content: string;
  createdAt: any;
  imageUrl?: string;
}

interface AnalyticsData {
  postId: string;
  platform: string;
  impressions: number;
  reach: number;
  engagement: number;
  likes: number;
  comments: number;
  shares: number;
  clicks: number;
  date: string;
}

interface PlatformMetrics {
  totalPosts: number;
  totalImpressions: number;
  totalReach: number;
  totalEngagement: number;
  avgEngagementRate: number;
}

const Analytics: React.FC = () => {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [posts, setPosts] = useState<Post[]>([]);
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData[]>([]);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [selectedPlatform, setSelectedPlatform] = useState<string>('all');
  const [dateRange, setDateRange] = useState<string>('30');
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [credentials, setCredentials] = useState<any>({});

  const platforms = [
    { id: 'all', name: 'All Platforms', color: '#6366f1' },
    { id: 'facebook', name: 'Facebook', color: '#1877f2' },
    { id: 'facebook_ads', name: 'Facebook Ads', color: '#e74c3c' },
    { id: 'instagram', name: 'Instagram', color: '#e4405f' },
    { id: 'linkedin', name: 'LinkedIn', color: '#0077b5' }
  ];

  useEffect(() => {
    if (currentUser) {
      loadData();
    }
  }, [currentUser, selectedPlatform, dateRange]);

  const loadData = async () => {
    setIsLoading(true);
    try {
      // Load credentials
      const { success: credSuccess, data: credData } = await getCredentials(currentUser!.uid);
      if (credSuccess && credData) {
        const credentialsMap: any = {};
        credData.forEach((cred: any) => {
          credentialsMap[cred.type] = cred;
        });
        setCredentials(credentialsMap);
      }

      // Load posts
      const { success: postSuccess, content } = await getUserContentHistory(currentUser!.uid, 50);
      if (postSuccess) {
        const filteredPosts = selectedPlatform === 'all' 
          ? content 
          : content.filter(post => post.platform === selectedPlatform);
        setPosts(filteredPosts);

        // Load analytics for each post
        await loadAnalyticsData(filteredPosts, credentialsMap);
      }
    } catch (error) {
      console.error('Error loading analytics data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadAnalyticsData = async (posts: Post[], credentials: any) => {
    const analyticsPromises = posts.map(async (post) => {
      try {
        let insights;
        switch (post.platform) {
          case 'facebook':
            if (credentials.facebook) {
              insights = await fetchFacebookInsights(
                post.postId, 
                credentials.facebook.accessToken,
                parseInt(dateRange)
              );
            }
            break;
          case 'facebook_ads':
            if (credentials.facebook_ads) {
              insights = await fetchFacebookAdsInsights(
                post.postId,
                credentials.facebook_ads.accessToken,
                parseInt(dateRange)
              );
            }
            break;
          case 'instagram':
            if (credentials.instagram) {
              insights = await fetchInstagramInsights(
                post.postId,
                credentials.instagram.accessToken,
                parseInt(dateRange)
              );
            }
            break;
          case 'linkedin':
            if (credentials.linkedin) {
              insights = await fetchLinkedInInsights(
                post.postId,
                credentials.linkedin.accessToken,
                parseInt(dateRange)
              );
            }
            break;
        }

        if (insights) {
          return {
            postId: post.postId,
            platform: post.platform,
            impressions: insights.impressions || 0,
            reach: insights.reach || 0,
            engagement: insights.engagement || 0,
            likes: insights.likes || 0,
            comments: insights.comments || 0,
            shares: insights.shares || 0,
            clicks: insights.clicks || 0,
            date: post.createdAt?.toDate?.()?.toISOString().split('T')[0] || new Date().toISOString().split('T')[0]
          };
        }
      } catch (error) {
        console.error(`Error fetching insights for ${post.platform} post ${post.postId}:`, error);
      }
      return null;
    });

    const results = await Promise.all(analyticsPromises);
    const validResults = results.filter(result => result !== null) as AnalyticsData[];
    setAnalyticsData(validResults);
  };

  const refreshData = async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  };

  const calculatePlatformMetrics = (platform: string): PlatformMetrics => {
    const platformData = platform === 'all' 
      ? analyticsData 
      : analyticsData.filter(data => data.platform === platform);

    const totalPosts = platformData.length;
    const totalImpressions = platformData.reduce((sum, data) => sum + data.impressions, 0);
    const totalReach = platformData.reduce((sum, data) => sum + data.reach, 0);
    const totalEngagement = platformData.reduce((sum, data) => sum + data.engagement, 0);
    const avgEngagementRate = totalImpressions > 0 ? (totalEngagement / totalImpressions) * 100 : 0;

    return {
      totalPosts,
      totalImpressions,
      totalReach,
      totalEngagement,
      avgEngagementRate
    };
  };

  const getChartData = () => {
    const groupedData = analyticsData.reduce((acc, data) => {
      const date = data.date;
      if (!acc[date]) {
        acc[date] = {
          date,
          impressions: 0,
          reach: 0,
          engagement: 0,
          clicks: 0
        };
      }
      acc[date].impressions += data.impressions;
      acc[date].reach += data.reach;
      acc[date].engagement += data.engagement;
      acc[date].clicks += data.clicks;
      return acc;
    }, {} as any);

    return Object.values(groupedData).sort((a: any, b: any) => 
      new Date(a.date).getTime() - new Date(b.date).getTime()
    );
  };

  const getPlatformDistribution = () => {
    const distribution = analyticsData.reduce((acc, data) => {
      if (!acc[data.platform]) {
        acc[data.platform] = 0;
      }
      acc[data.platform] += data.engagement;
      return acc;
    }, {} as any);

    return Object.entries(distribution).map(([platform, engagement]) => ({
      name: platforms.find(p => p.id === platform)?.name || platform,
      value: engagement,
      color: platforms.find(p => p.id === platform)?.color || '#6366f1'
    }));
  };

  const metrics = calculatePlatformMetrics(selectedPlatform);
  const chartData = getChartData();
  const platformDistribution = getPlatformDistribution();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto mb-4"></div>
          <p className="text-gray-700 font-medium">Loading Analytics...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center">
              <button
                onClick={() => navigate('/dashboard')}
                className="flex items-center space-x-2 text-gray-600 hover:text-gray-900 transition-colors mr-6"
              >
                <ArrowLeft className="w-5 h-5" />
                <span>Back to Dashboard</span>
              </button>
              <div className="flex items-center">
                <div className="w-8 h-8 bg-gradient-to-r from-indigo-500 to-purple-600 rounded-lg flex items-center justify-center mr-3">
                  <BarChart3 className="w-5 h-5 text-white" />
                </div>
                <h1 className="text-xl font-bold text-gray-900">Analytics Dashboard</h1>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <button
                onClick={refreshData}
                disabled={isRefreshing}
                className="flex items-center space-x-2 px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm border p-6 mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <Filter className="w-5 h-5 text-gray-500" />
                <span className="text-sm font-medium text-gray-700">Filters:</span>
              </div>
              
              <select
                value={selectedPlatform}
                onChange={(e) => setSelectedPlatform(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
              >
                {platforms.map(platform => (
                  <option key={platform.id} value={platform.id}>
                    {platform.name}
                  </option>
                ))}
              </select>

              <select
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-sm"
              >
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
              </select>
            </div>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Posts</p>
                <p className="text-2xl font-bold text-gray-900">{metrics.totalPosts}</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <Activity className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Impressions</p>
                <p className="text-2xl font-bold text-gray-900">{metrics.totalImpressions.toLocaleString()}</p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <Eye className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Reach</p>
                <p className="text-2xl font-bold text-gray-900">{metrics.totalReach.toLocaleString()}</p>
              </div>
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Engagement</p>
                <p className="text-2xl font-bold text-gray-900">{metrics.totalEngagement.toLocaleString()}</p>
              </div>
              <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-orange-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Avg. Engagement Rate</p>
                <p className="text-2xl font-bold text-gray-900">{metrics.avgEngagementRate.toFixed(1)}%</p>
              </div>
              <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
                <Heart className="w-6 h-6 text-red-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Performance Over Time */}
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Performance Over Time</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="impressions" stroke="#3b82f6" strokeWidth={2} />
                <Line type="monotone" dataKey="engagement" stroke="#10b981" strokeWidth={2} />
                <Line type="monotone" dataKey="reach" stroke="#8b5cf6" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Platform Distribution */}
          <div className="bg-white rounded-lg shadow-sm border p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Engagement by Platform</h3>
            <ResponsiveContainer width="100%" height={300}>
              <RechartsPieChart>
                <Pie
                  data={platformDistribution}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                >
                  {platformDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </RechartsPieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Posts List */}
        <div className="bg-white rounded-lg shadow-sm border">
          <div className="px-6 py-4 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">Recent Posts</h3>
          </div>
          
          <div className="divide-y divide-gray-200">
            {posts.length === 0 ? (
              <div className="p-8 text-center">
                <Activity className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No posts found for the selected criteria.</p>
              </div>
            ) : (
              posts.map((post) => {
                const postAnalytics = analyticsData.find(data => data.postId === post.postId);
                const platform = platforms.find(p => p.id === post.platform);
                
                return (
                  <div
                    key={post.id}
                    className="p-6 hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => setSelectedPost(post)}
                  >
                    <div className="flex items-start space-x-4">
                      {post.imageUrl && (
                        <img
                          src={post.imageUrl}
                          alt="Post"
                          className="w-16 h-16 rounded-lg object-cover"
                        />
                      )}
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-2">
                          <span
                            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium text-white"
                            style={{ backgroundColor: platform?.color }}
                          >
                            {platform?.name}
                          </span>
                          <span className="text-sm text-gray-500">
                            {post.createdAt?.toDate?.()?.toLocaleDateString()}
                          </span>
                        </div>
                        
                        <p className="text-sm text-gray-900 line-clamp-2 mb-3">
                          {post.content}
                        </p>
                        
                        {postAnalytics && (
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                            <div className="flex items-center space-x-1">
                              <Eye className="w-4 h-4 text-gray-400" />
                              <span className="text-gray-600">
                                {postAnalytics.impressions.toLocaleString()} impressions
                              </span>
                            </div>
                            <div className="flex items-center space-x-1">
                              <Heart className="w-4 h-4 text-gray-400" />
                              <span className="text-gray-600">
                                {postAnalytics.likes.toLocaleString()} likes
                              </span>
                            </div>
                            <div className="flex items-center space-x-1">
                              <MessageCircle className="w-4 h-4 text-gray-400" />
                              <span className="text-gray-600">
                                {postAnalytics.comments.toLocaleString()} comments
                              </span>
                            </div>
                            <div className="flex items-center space-x-1">
                              <Share2 className="w-4 h-4 text-gray-400" />
                              <span className="text-gray-600">
                                {postAnalytics.shares.toLocaleString()} shares
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Post Detail Modal */}
        {selectedPost && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Post Details</h3>
                  <button
                    onClick={() => setSelectedPost(null)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    ×
                  </button>
                </div>
                
                {selectedPost.imageUrl && (
                  <img
                    src={selectedPost.imageUrl}
                    alt="Post"
                    className="w-full h-48 object-cover rounded-lg mb-4"
                  />
                )}
                
                <p className="text-gray-900 mb-4">{selectedPost.content}</p>
                
                {(() => {
                  const postAnalytics = analyticsData.find(data => data.postId === selectedPost.postId);
                  if (!postAnalytics) return <p className="text-gray-500">No analytics data available</p>;
                  
                  return (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-blue-50 p-4 rounded-lg">
                        <div className="flex items-center space-x-2">
                          <Eye className="w-5 h-5 text-blue-600" />
                          <span className="font-medium text-blue-900">Impressions</span>
                        </div>
                        <p className="text-2xl font-bold text-blue-900 mt-1">
                          {postAnalytics.impressions.toLocaleString()}
                        </p>
                      </div>
                      
                      <div className="bg-green-50 p-4 rounded-lg">
                        <div className="flex items-center space-x-2">
                          <Users className="w-5 h-5 text-green-600" />
                          <span className="font-medium text-green-900">Reach</span>
                        </div>
                        <p className="text-2xl font-bold text-green-900 mt-1">
                          {postAnalytics.reach.toLocaleString()}
                        </p>
                      </div>
                      
                      <div className="bg-purple-50 p-4 rounded-lg">
                        <div className="flex items-center space-x-2">
                          <Heart className="w-5 h-5 text-purple-600" />
                          <span className="font-medium text-purple-900">Likes</span>
                        </div>
                        <p className="text-2xl font-bold text-purple-900 mt-1">
                          {postAnalytics.likes.toLocaleString()}
                        </p>
                      </div>
                      
                      <div className="bg-orange-50 p-4 rounded-lg">
                        <div className="flex items-center space-x-2">
                          <MessageCircle className="w-5 h-5 text-orange-600" />
                          <span className="font-medium text-orange-900">Comments</span>
                        </div>
                        <p className="text-2xl font-bold text-orange-900 mt-1">
                          {postAnalytics.comments.toLocaleString()}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default Analytics;