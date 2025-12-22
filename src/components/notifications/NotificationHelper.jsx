import { base44 } from "@/api/base44Client";

export const createNotification = async ({ userId, title, message, type, link, relatedEntityId }) => {
  try {
    await base44.entities.Notification.create({
      user_id: userId,
      title,
      message,
      type,
      link,
      related_entity_id: relatedEntityId,
      is_read: false
    });
  } catch (error) {
    console.error("Failed to create notification:", error);
  }
};

export const notifyFileUpload = async ({ projectId, fileName, uploadedBy, uploadedByName, collaborators }) => {
  const notifications = collaborators
    .filter(c => c.user_id && c.user_id !== uploadedBy && c.status === "ACCEPTED")
    .map(c => 
      createNotification({
        userId: c.user_id,
        title: "New File Uploaded",
        message: `${uploadedByName || 'Someone'} uploaded "${fileName}"`,
        type: "project",
        link: `/ProjectDetail?id=${projectId}`,
        relatedEntityId: projectId
      })
    );
  
  await Promise.all(notifications);
};

export const notifyNewComment = async ({ projectId, fileId, commentBy, commentByName, commentText, collaborators }) => {
  const notifications = collaborators
    .filter(c => c.user_id && c.user_id !== commentBy && c.status === "ACCEPTED")
    .map(c => 
      createNotification({
        userId: c.user_id,
        title: "New Comment",
        message: `${commentByName || 'Someone'} commented: "${commentText.substring(0, 50)}${commentText.length > 50 ? '...' : ''}"`,
        type: "message",
        link: `/ProjectDetail?id=${projectId}`,
        relatedEntityId: fileId
      })
    );
  
  await Promise.all(notifications);
};

export const notifyTaskAssignment = async ({ taskId, projectId, assignedTo, assignedBy, assignedByName, taskTitle }) => {
  if (!assignedTo || assignedTo === assignedBy) return;
  
  await createNotification({
    userId: assignedTo,
    title: "Task Assigned",
    message: `${assignedByName || 'Someone'} assigned you to: "${taskTitle}"`,
    type: "task",
    link: `/ProjectDetail?id=${projectId}`,
    relatedEntityId: taskId
  });
};

export const notifyProjectUpdate = async ({ projectId, updatedBy, updatedByName, updateType, collaborators }) => {
  const notifications = collaborators
    .filter(c => c.user_id && c.user_id !== updatedBy && c.status === "ACCEPTED")
    .map(c => 
      createNotification({
        userId: c.user_id,
        title: "Project Updated",
        message: `${updatedByName || 'Someone'} made changes to the project (${updateType})`,
        type: "project",
        link: `/ProjectDetail?id=${projectId}`,
        relatedEntityId: projectId
      })
    );
  
  await Promise.all(notifications);
};

export const notifyVideoCallStarted = async ({ threadId, roomId, artistId, hostName, participants }) => {
  // Get all thread participants
  const thread = await base44.entities.ChatThread.get(threadId);
  if (!thread || !thread.participant_ids) return;
  
  const notifications = thread.participant_ids.map(userId => 
    createNotification({
      userId,
      title: "Video Call Started",
      message: `${hostName} started a video call`,
      type: "message",
      link: `/Messages?joinCall=${roomId}`,
      relatedEntityId: roomId
    })
  );
  
  await Promise.all(notifications);
};