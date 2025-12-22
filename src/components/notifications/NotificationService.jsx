import { base44 } from "@/api/base44Client";

/**
 * Centralized notification service for sending notifications across the app
 */

export const NotificationService = {
  /**
   * Send a notification to a user
   */
  async send({ 
    recipientUserId, 
    type, 
    title, 
    message, 
    link, 
    bandId, 
    organizationId, 
    metadata 
  }) {
    try {
      await base44.functions.invoke('sendNotification', {
        recipientUserId,
        type,
        title,
        message,
        link,
        bandId,
        organizationId,
        metadata
      });
    } catch (error) {
      console.error('Error sending notification:', error);
    }
  },

  /**
   * Notify about a new invitation
   */
  async notifyInvitation({ recipientUserId, inviterName, bandName, bandId, organizationId }) {
    await this.send({
      recipientUserId,
      type: 'invitation',
      title: 'New Band Invitation',
      message: `${inviterName} invited you to join ${bandName}`,
      link: '/AcceptInvite',
      bandId,
      organizationId,
      metadata: { actor_name: inviterName }
    });
  },

  /**
   * Notify about a task assignment
   */
  async notifyTaskAssignment({ recipientUserId, assignerName, taskTitle, projectId, taskId, bandId, organizationId }) {
    await this.send({
      recipientUserId,
      type: 'task_assignment',
      title: 'New Task Assigned',
      message: `${assignerName} assigned you a task: "${taskTitle}"`,
      link: `/ProjectDetail?id=${projectId}`,
      bandId,
      organizationId,
      metadata: { project_id: projectId, task_id: taskId, actor_name: assignerName }
    });
  },

  /**
   * Notify about project updates
   */
  async notifyProjectUpdate({ recipientUserIds, actorName, projectName, updateType, projectId, bandId, organizationId }) {
    const messages = {
      created: `${actorName} created a new project: "${projectName}"`,
      status_changed: `${actorName} updated the status of "${projectName}"`,
      updated: `${actorName} made changes to "${projectName}"`
    };

    const message = messages[updateType] || messages.updated;

    for (const userId of recipientUserIds) {
      await this.send({
        recipientUserId: userId,
        type: 'project_update',
        title: 'Project Update',
        message,
        link: `/ProjectDetail?id=${projectId}`,
        bandId,
        organizationId,
        metadata: { project_id: projectId, actor_name: actorName }
      });
    }
  },

  /**
   * Notify about file comments
   */
  async notifyFileComment({ recipientUserIds, commenterName, fileName, projectId, fileId, bandId, organizationId }) {
    for (const userId of recipientUserIds) {
      await this.send({
        recipientUserId: userId,
        type: 'file_comment',
        title: 'New Comment',
        message: `${commenterName} commented on "${fileName}"`,
        link: `/ProjectDetail?id=${projectId}`,
        bandId,
        organizationId,
        metadata: { project_id: projectId, file_id: fileId, actor_name: commenterName }
      });
    }
  },

  /**
   * Notify about mentions in comments or chats
   */
  async notifyMention({ recipientUserId, mentionerName, context, contextLink, bandId, organizationId }) {
    await this.send({
      recipientUserId,
      type: 'mention',
      title: 'You were mentioned',
      message: `${mentionerName} mentioned you in ${context}`,
      link: contextLink,
      bandId,
      organizationId,
      metadata: { actor_name: mentionerName }
    });
  },

  /**
   * Notify about chat messages
   */
  async notifyChatMessage({ recipientUserIds, senderName, threadName, threadId, messagePreview, bandId, organizationId }) {
    for (const userId of recipientUserIds) {
      await this.send({
        recipientUserId: userId,
        type: 'chat_message',
        title: 'New Message',
        message: `${senderName} in ${threadName}: ${messagePreview}`,
        link: `/Messages?thread=${threadId}`,
        bandId,
        organizationId,
        metadata: { thread_id: threadId, actor_name: senderName }
      });
    }
  },

  /**
   * Notify about video calls
   */
  async notifyVideoCall({ recipientUserIds, callerName, threadName, roomId, threadId, bandId, organizationId }) {
    for (const userId of recipientUserIds) {
      await this.send({
        recipientUserId: userId,
        type: 'video_call',
        title: 'Video Call Started',
        message: `${callerName} started a video call in ${threadName}`,
        link: `/Messages?thread=${threadId}`,
        bandId,
        organizationId,
        metadata: { thread_id: threadId, room_id: roomId, actor_name: callerName }
      });
    }
  }
};

export default NotificationService;