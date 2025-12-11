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

export const notifyFileUpload = async ({ projectId, fileName, uploadedBy, collaborators }) => {
  const notifications = collaborators
    .filter(c => c.user_id && c.user_id !== uploadedBy && c.status === "ACCEPTED")
    .map(c => 
      createNotification({
        userId: c.user_id,
        title: "New File Uploaded",
        message: `${uploadedBy} uploaded "${fileName}"`,
        type: "project",
        link: `/project/${projectId}`,
        relatedEntityId: projectId
      })
    );
  
  await Promise.all(notifications);
};

export const notifyNewComment = async ({ projectId, fileId, commentBy, commentText, collaborators }) => {
  const notifications = collaborators
    .filter(c => c.user_id && c.user_id !== commentBy && c.status === "ACCEPTED")
    .map(c => 
      createNotification({
        userId: c.user_id,
        title: "New Comment",
        message: `${commentBy} commented: "${commentText.substring(0, 50)}${commentText.length > 50 ? '...' : ''}"`,
        type: "message",
        link: `/project/${projectId}`,
        relatedEntityId: fileId
      })
    );
  
  await Promise.all(notifications);
};

export const notifyTaskAssignment = async ({ taskId, projectId, assignedTo, assignedBy, taskTitle }) => {
  if (!assignedTo || assignedTo === assignedBy) return;
  
  await createNotification({
    userId: assignedTo,
    title: "Task Assigned",
    message: `${assignedBy} assigned you to: "${taskTitle}"`,
    type: "task",
    link: `/project/${projectId}`,
    relatedEntityId: taskId
  });
};

export const notifyProjectUpdate = async ({ projectId, updatedBy, updateType, collaborators }) => {
  const notifications = collaborators
    .filter(c => c.user_id && c.user_id !== updatedBy && c.status === "ACCEPTED")
    .map(c => 
      createNotification({
        userId: c.user_id,
        title: "Project Updated",
        message: `${updatedBy} made changes to the project (${updateType})`,
        type: "project",
        link: `/project/${projectId}`,
        relatedEntityId: projectId
      })
    );
  
  await Promise.all(notifications);
};