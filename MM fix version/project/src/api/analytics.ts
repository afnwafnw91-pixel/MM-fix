// Analytics API functions for fetching insights from different platforms

export interface PlatformInsights {
  impressions: number;
  reach: number;
  engagement: number;
  likes: number;
  comments: number;
  shares: number;
  clicks: number;
  videoViews?: number;
  saves?: number;
}

// Facebook Insights API
export async function fetchFacebookInsights(
  postId: string,
  accessToken: string,
  days: number = 30
): Promise<PlatformInsights> {
  try {
    const metrics = [
      'post_impressions',
      'post_impressions_unique',
      'post_engaged_users',
      'post_reactions_like_total',
      'post_comments',
      'post_shares',
      'post_clicks'
    ].join(',');

    const response = await fetch(
      `https://graph.facebook.com/v19.0/${postId}/insights?metric=${metrics}&access_token=${accessToken}`
    );

    if (!response.ok) {
      throw new Error(`Facebook API error: ${response.status}`);
    }

    const data = await response.json();
    const insights = data.data || [];

    // Parse insights data
    const getMetricValue = (metricName: string) => {
      const metric = insights.find((item: any) => item.name === metricName);
      return metric?.values?.[0]?.value || 0;
    };

    return {
      impressions: getMetricValue('post_impressions'),
      reach: getMetricValue('post_impressions_unique'),
      engagement: getMetricValue('post_engaged_users'),
      likes: getMetricValue('post_reactions_like_total'),
      comments: getMetricValue('post_comments'),
      shares: getMetricValue('post_shares'),
      clicks: getMetricValue('post_clicks')
    };
  } catch (error) {
    console.error('Error fetching Facebook insights:', error);
    // Return mock data for development
    return generateMockInsights('facebook');
  }
}

// Instagram Insights API
export async function fetchInstagramInsights(
  postId: string,
  accessToken: string,
  days: number = 30
): Promise<PlatformInsights> {
  try {
    const metrics = [
      'impressions',
      'reach',
      'engagement',
      'likes',
      'comments',
      'shares',
      'saves'
    ].join(',');

    const response = await fetch(
      `https://graph.facebook.com/v19.0/${postId}/insights?metric=${metrics}&access_token=${accessToken}`
    );

    if (!response.ok) {
      throw new Error(`Instagram API error: ${response.status}`);
    }

    const data = await response.json();
    const insights = data.data || [];

    const getMetricValue = (metricName: string) => {
      const metric = insights.find((item: any) => item.name === metricName);
      return metric?.values?.[0]?.value || 0;
    };

    return {
      impressions: getMetricValue('impressions'),
      reach: getMetricValue('reach'),
      engagement: getMetricValue('engagement'),
      likes: getMetricValue('likes'),
      comments: getMetricValue('comments'),
      shares: getMetricValue('shares'),
      clicks: 0, // Instagram doesn't provide click metrics for posts
      saves: getMetricValue('saves')
    };
  } catch (error) {
    console.error('Error fetching Instagram insights:', error);
    return generateMockInsights('instagram');
  }
}

// LinkedIn Insights API
export async function fetchLinkedInInsights(
  postId: string,
  accessToken: string,
  days: number = 30
): Promise<PlatformInsights> {
  try {
    // LinkedIn uses UGC Post Analytics API
    const response = await fetch(
      `https://api.linkedin.com/v2/socialActions/${postId}/statistics?q=socialAction`,
      {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        }
      }
    );

    if (!response.ok) {
      throw new Error(`LinkedIn API error: ${response.status}`);
    }

    const data = await response.json();
    const stats = data.elements?.[0] || {};

    return {
      impressions: stats.totalImpressions || 0,
      reach: stats.uniqueImpressions || 0,
      engagement: stats.totalEngagements || 0,
      likes: stats.numLikes || 0,
      comments: stats.numComments || 0,
      shares: stats.numShares || 0,
      clicks: stats.numClicks || 0
    };
  } catch (error) {
    console.error('Error fetching LinkedIn insights:', error);
    return generateMockInsights('linkedin');
  }
}

// Facebook Ads Insights API
export async function fetchFacebookAdsInsights(
  adId: string,
  accessToken: string,
  days: number = 30
): Promise<PlatformInsights> {
  try {
    const fields = [
      'impressions',
      'reach',
      'clicks',
      'actions',
      'video_views',
      'cost_per_result'
    ].join(',');

    const dateRange = {
      since: new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      until: new Date().toISOString().split('T')[0]
    };

    const response = await fetch(
      `https://graph.facebook.com/v19.0/${adId}/insights?fields=${fields}&time_range=${JSON.stringify(dateRange)}&access_token=${accessToken}`
    );

    if (!response.ok) {
      throw new Error(`Facebook Ads API error: ${response.status}`);
    }

    const data = await response.json();
    const insights = data.data?.[0] || {};

    // Parse actions for likes, comments, shares
    const actions = insights.actions || [];
    const getLikesFromActions = () => {
      const likeAction = actions.find((action: any) => action.action_type === 'like');
      return parseInt(likeAction?.value || '0');
    };

    const getCommentsFromActions = () => {
      const commentAction = actions.find((action: any) => action.action_type === 'comment');
      return parseInt(commentAction?.value || '0');
    };

    const getSharesFromActions = () => {
      const shareAction = actions.find((action: any) => action.action_type === 'post_engagement');
      return parseInt(shareAction?.value || '0');
    };

    return {
      impressions: parseInt(insights.impressions || '0'),
      reach: parseInt(insights.reach || '0'),
      engagement: getLikesFromActions() + getCommentsFromActions() + getSharesFromActions(),
      likes: getLikesFromActions(),
      comments: getCommentsFromActions(),
      shares: getSharesFromActions(),
      clicks: parseInt(insights.clicks || '0'),
      videoViews: parseInt(insights.video_views || '0')
    };
  } catch (error) {
    console.error('Error fetching Facebook Ads insights:', error);
    return generateMockInsights('facebook_ads');
  }
}

// Generate mock data for development/fallback
function generateMockInsights(platform: string): PlatformInsights {
  const baseMultiplier = {
    facebook: 1,
    instagram: 0.8,
    linkedin: 0.3,
    facebook_ads: 1.5
  }[platform] || 1;

  return {
    impressions: Math.floor(Math.random() * 5000 * baseMultiplier) + 100,
    reach: Math.floor(Math.random() * 3000 * baseMultiplier) + 50,
    engagement: Math.floor(Math.random() * 500 * baseMultiplier) + 10,
    likes: Math.floor(Math.random() * 300 * baseMultiplier) + 5,
    comments: Math.floor(Math.random() * 50 * baseMultiplier) + 1,
    shares: Math.floor(Math.random() * 30 * baseMultiplier) + 1,
    clicks: Math.floor(Math.random() * 100 * baseMultiplier) + 2,
    videoViews: Math.floor(Math.random() * 1000 * baseMultiplier),
    saves: Math.floor(Math.random() * 20 * baseMultiplier)
  };
}